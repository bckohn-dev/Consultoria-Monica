import { describe,it,expect } from 'vitest';
import { readFilters,matchesFilters } from '../../shared/catalogFilters.js';

const catalog=[
 {id:'legacy-no',vagaGaragem:'false',suite:'false'},
 {id:'legacy-yes',vagaGaragem:' true ',suite:'TRUE'},
 {id:'canonical-no',vagaGaragem:false,garagem:true,suite:false},
 {id:'legacy-count',garagem:2,suite:1},
 {id:'legacy-fallback-no',garagem:' FALSE ',suite:false},
];
const search=query=>catalog.filter(item=>matchesFilters(item,readFilters(query))).map(item=>item.id);

describe('Legacy amenity contract',()=>{
 it('interprets false strings as absent when combining garage and suite filters',()=>{
  expect(search({garagem:'false',suite:'false'})).toEqual(['legacy-no','canonical-no','legacy-fallback-no']);
 });
 it('keeps affirmative strings and existing numeric amenity representations',()=>{
  expect(search({garagem:'true',suite:'true'})).toEqual(['legacy-yes','legacy-count']);
 });
 it('gives the canonical garage value precedence over the legacy fallback',()=>{
  expect(matchesFilters({vagaGaragem:'false',garagem:true},readFilters({garagem:'true'}))).toBe(false);
  expect(matchesFilters({vagaGaragem:null,garagem:'true'},readFilters({garagem:'true'}))).toBe(true);
 });
 it('preserves missing and zero amenity values as absent',()=>{
  for(const property of [{},{vagaGaragem:0,suite:0},{garagem:false,suite:false}]) {
   expect(matchesFilters(property,readFilters({garagem:'false',suite:'false'}))).toBe(true);
  }
 });
});
