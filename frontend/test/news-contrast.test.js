import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const css=readFileSync(new URL("../src/news-discovery.css",import.meta.url),"utf8");
const token=name=>{const m=css.match(new RegExp("--jn-card-"+name+":(#[0-9a-fA-F]{6})"));assert.ok(m,name);return m[1]};
function luminance(hex){const rgb=hex.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2]}
function contrast(a,b){const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)}
test("release card text and links meet WCAG AA contrast",()=>{for(const name of ["title","text","meta","link"])assert.ok(contrast(token(name),token("bg"))>=4.5,name)});
test("release card button border and hover colors remain visible",()=>{assert.ok(contrast(token("border"),token("bg"))>=3);assert.ok(contrast(token("title"),"#263A50")>=4.5);assert.ok(contrast(token("link"),"#263A50")>=3)});
test("photo credit and light controls remain legible",()=>{assert.ok(contrast("#C9D3E0","#101A27")>=4.5);assert.ok(contrast("#17232C","#FFFFFF")>=4.5);assert.ok(contrast("#536575","#FFFFFF")>=4.5);assert.ok(contrast("#8495A5","#FFFFFF")>=3)});
