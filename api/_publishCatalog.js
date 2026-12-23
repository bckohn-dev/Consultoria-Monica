import { releaseReference, releaseQuery, releaseData } from './_catalogRelease.js';
import { dataEnvironment } from './_properties.js';
const reservationMs=30000;
const fail=(message,status)=>Object.assign(new Error(message),{status});
export function publishHook() {
  try {
    const url=new URL(process.env.CATALOG_PUBLISH_HOOK || '');
    if(url.protocol!=='https:' || url.host!=='api.vercel.com' || url.username || url.password || url.search || url.hash || !/^\/v1\/integrations\/deploy\/prj_[A-Za-z0-9]+\/[A-Za-z0-9_-]+$/.test(url.pathname)) return null;
    return url.href;
  }catch{return null;}
}
export async function publishCatalog(db,{now=Date.now(),request=fetch}={}) {
  const hook=publishHook();
  if(!hook) throw fail('A publicação ainda precisa ser configurada neste ambiente.',503);
  const reference=db.collection('catalog_publications').doc(dataEnvironment());
  const started=Date.now();
  const pendingUntil=now+reservationMs;
  const frozen=releaseReference(db);
  const candidate=await db.runTransaction(async tx=>{
    const snapshot=await tx.get(reference);
    const previous=snapshot.exists ? snapshot.data() : {};
    const day=new Date(now).toISOString().slice(0,10);
    const count=previous.day===day ? Number(previous.count||0) : 0;
    const cooldown=Number.isFinite(previous.lastAttempt) ? previous.lastAttempt+120000-now : 0;
    const daily=count>=10 ? 86400000-(now%86400000) : 0;
    const retryAfter=Math.ceil(Math.max(cooldown,daily)/1000);
    if(retryAfter>0) {
      const reason=daily ? 'Limite diário de 10 publicações atingido.' : 'Publicação recente.';
      const time=new Date(now+retryAfter*1000).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'});
      throw Object.assign(fail(reason+' Tente novamente em '+time+' (horário de Brasília).',429),{retryAfter});
    }
    const baseline=await tx.get(frozen);
    if(!baseline.exists) throw fail('Inicialize a versão do catálogo antes de publicar.',503);
    const catalog=await tx.get(releaseQuery(db));
    const release=releaseData(catalog.docs,now);
    // Reserve before the network call. An ambiguous timeout must not trigger an automatic duplicate deployment.
    tx.set(reference,{day,count:count+1,lastAttempt:now});
    // Keep the candidate in memory. Early builds wait on the old snapshot.
    tx.update(frozen,{pendingUntil});
    return release;
  });
  try {
    if(Date.now()-started>=reservationMs) throw new Error('Publication reservation expired');
    const response=await request(hook,{method:'POST',redirect:'error',signal:AbortSignal.timeout(15000)});
    if(!response.ok) throw new Error('Deploy hook rejected');
    const result=await response.json();
    if(!result?.job?.id || !['PENDING','RUNNING','QUEUED','READY'].includes(result.job.state)) throw new Error('Invalid deployment acknowledgement');
    await db.runTransaction(async tx=>{
      const current=await tx.get(frozen);
      if(current.data()?.pendingUntil!==pendingUntil || Date.now()-started>=reservationMs) {
        throw new Error('Publication reservation expired');
      }
      tx.set(frozen,candidate);
    });
    return {requested:true};
  } catch {
    throw fail('Não foi possível confirmar a publicação. Confira os deployments no Vercel antes de tentar novamente.',503);
  }
}
