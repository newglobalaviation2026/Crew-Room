import test from 'node:test';import assert from 'node:assert/strict';import {gateRules} from './prepare-subscription-rules.mjs';
const root=(body)=>"rules_version = '2';\nservice cloud.firestore {\nmatch /databases/{database}/documents {\n"+body+"\n}\n}";
const fragment="function gaSubscriptionLive(){ return true; }";
test('preserves quoted semicolons and exact conditions',()=>{const r=gateRules(root("match /a/{id} { allow create: if x.matches('^data:image/png;base64,[A-Z]+$') && y; }"),fragment,{expectedCount:1});assert.equal(r.wrapped,1);assert.ok(r.source.includes("if (x.matches('^data:image/png;base64,[A-Z]+$') && y) && gaSubscriptionLive();"))});
test('inline allow and false exceptions',()=>{const r=gateRules(root("match /a/{id} { allow get: if ok(); allow update: if false; }"),fragment,{expectedCount:2});assert.equal(r.wrapped,1);assert.ok(r.source.includes("allow update: if false;"))});
test('comment containing allow not transformed',()=>{const r=gateRules(root("// allow get: if true;\nmatch /a/{id} {allow read: if ok();}"),fragment,{expectedCount:1});assert.equal(r.wrapped,1)});
test('identity recovery self permission preserved',()=>{const r=gateRules(root("match /skyopsCrewProfiles/{uid} { allow get: if crewSignedIn() && (request.auth.uid == uid || crewAdmin()); }"),fragment,{expectedCount:1});assert.ok(r.source.includes("request.auth.uid == uid || (crewAdmin() && gaSubscriptionLive())"))});
test('fails closed on unexpected scope count',()=>assert.throws(()=>gateRules(root("match /a/{id} {allow get: if true;}"),fragment,{expectedCount:2})));
test('rejects repeated application',()=>assert.throws(()=>gateRules(root(fragment),fragment,{expectedCount:0})));
