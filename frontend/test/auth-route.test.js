import test from "node:test";
import assert from "node:assert/strict";
import {isToolsAuthEntry,validToolsOAuthDestination,protectedDestination} from "../src/auth-route.js";
test("dedicated login and root OAuth callback are recognized",()=>{
 for(const path of ["/login","/auth/callback","/?code=fixture","/?error=access_denied","/?login=1"])assert.equal(isToolsAuthEntry("https://tools.jenlow.net"+path),true);
 assert.equal(isToolsAuthEntry("https://tools.jenlow.net/equipment"),false);
});
test("Google authorization must return to the exact Tools callback",()=>{
 const provider="https://example.supabase.co", callback="https://tools.jenlow.net/";
 const url=provider+"/auth/v1/authorize?provider=google&redirect_to=";
 assert.equal(validToolsOAuthDestination(url+encodeURIComponent(callback),provider,callback),true);
 assert.equal(validToolsOAuthDestination(url+encodeURIComponent("https://network.jenlow.net/"),provider,callback),false);
 assert.equal(validToolsOAuthDestination("https://evil.example/auth/v1/authorize?provider=google&redirect_to="+encodeURIComponent(callback),provider,callback),false);
});

test("only internal Tools destinations may be restored",()=>{
 for(const path of ["/studio","/studio/workspace","/equipment","/equipment/compare","/news","/market","/tools"])assert.equal(protectedDestination(path),path);
 for(const path of ["/login","/auth/callback","//evil.example","https://evil.example","/unrecognized"])assert.equal(protectedDestination(path),"/studio");
});

test("only exact Material category routes restore after login",()=>{
 assert.equal(protectedDestination("/equipment/interfaces"),"/equipment/interfaces");
 assert.equal(protectedDestination("/equipment/all-products"),"/equipment/all-products");
 assert.equal(protectedDestination("/equipment/invalid"),"/studio");
 assert.equal(protectedDestination("/equipment/interfaces/extra"),"/studio");
});
