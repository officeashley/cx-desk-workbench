import {validCase} from './validation.js';
export const LSK='cxwb.cases';
export function readCases(){try{const v=JSON.parse(localStorage.getItem(LSK)||'[]');return Array.isArray(v)?v.filter(validCase):[]}catch{return []}}
export function writeCases(items){localStorage.setItem(LSK,JSON.stringify(items));}
