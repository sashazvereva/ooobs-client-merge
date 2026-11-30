import test from 'node:test';import assert from 'node:assert/strict';import {merge,phone,email} from './lib/merge.js';
const c=(id,name,phone,email,amount,status='new',updated_at='2026-01-01')=>({id,name,phone,email,amount,status,updated_at});
const e=(code,full_name,phones,emails,balance,changed='2026-02-01')=>({code,full_name,contacts:{phones,emails},balance,changed});
test('normalization',()=>{assert.equal(phone('8 (999) 123-45-67'),'+79991234567');assert.equal(phone('9991234567'),'+79991234567');assert.equal(phone('123'),null);assert.equal(email(' A@B.RU '),'a@b.ru');assert.equal(email('bad'),null);});
test('transitive graph, shared contacts, spam, invalid, newest, sums, idempotence',()=>{
 const crm=[c(1,'Иван Иванов','89991234567','a@x.ru',100),c(2,'Иванов Иван','79991234567','b@x.ru',200),c(3,'Петр','89990000001','info@x.ru',10),c(4,'Олег','89990000002','info@x.ru',20),c(5,'Анна','89990000003','info@x.ru',30),c(6,'Spam','89991234567','b@x.ru',900,'spam'),c(7,'Invalid','123','oops',20)];
 const erp=[e('a','Иван Иванов новый',[],['b@x.ru'],300),e('b','Петр',['89990000001','88001234567'],[],1),e('c','Олег',['89990000002','88001234567'],[],2),e('d','Анна',['89990000003','88001234567'],[],3)];
 const r=merge(crm,erp);assert.deepEqual(r.service_contacts,['+78001234567','info@x.ru']);assert.deepEqual(r.result.stats,{crm_fetched:7,erp_fetched:4,records_dropped:2,duplicates_merged:5,unique_clients:4});const i=r.result.clients.find(x=>x.name==='Иван Иванов новый');assert.deepEqual(i,{name:'Иван Иванов новый',phones:['+79991234567'],emails:['a@x.ru','b@x.ru'],amount:600,sources:['crm','erp']});assert.deepEqual(merge(crm,erp),r);
});
test('three records same person with same contact are not service',()=>{const r=merge([c(1,'Иван Иванов','89991234567','',1),c(2,'Иванов Иван','89991234567','',2),c(3,'Иван Иванов','89991234567','',3)],[]);assert.equal(r.result.stats.unique_clients,1);assert.deepEqual(r.service_contacts,[]);});
