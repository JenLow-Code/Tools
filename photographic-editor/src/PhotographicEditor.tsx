import React,{useEffect,useMemo,useRef,useState} from 'react';
import {View,Text,Pressable,ScrollView,TextInput,Image as Thumbnail,StyleSheet,useWindowDimensions} from 'react-native';
import {Canvas,Group,Image as SkiaImage,Rect,useImage,vec} from '@shopify/react-native-skia';
import {Gesture,GestureDetector,GestureHandlerRootView} from 'react-native-gesture-handler';
import {add,duplicate,edit,hit,isPhotoAsset,layer,remove,validateLayout,type Layout,type LayoutRepository,type PhotoAsset,type SceneObject,type Category} from './model';
const groups:Record<Category,string>={keyboards:'Keyboards & synthesizers',pianos:'Pianos',drums:'Drums & percussion',speakers:'Monitors & speakers',amplifiers:'Amplifiers',guitars:'Guitars & basses',mixers:'Mixing desks',studio:'Racks & studio equipment',furniture:'Furniture'};
const clamp=(v:number,min:number,max:number)=>Math.max(min,Math.min(max,v));
const newId=()=>globalThis.crypto?.randomUUID?.()??('object-'+Date.now()+'-'+Math.random().toString(36).slice(2));
function Sprite({object,asset,selected}:{object:SceneObject;asset:PhotoAsset;selected:boolean}){
 const image=useImage(asset.uri),w=object.widthCm*object.scale,h=object.heightCm*object.scale;
 if(!image)return null;
 return <Group origin={vec(object.xCm,object.yCm)} transform={[{rotate:object.rotationDeg*Math.PI/180}]}>
  <SkiaImage image={image} x={object.xCm-w/2} y={object.yCm-h/2} width={w} height={h} fit="contain"/>
  {selected&&<Rect x={object.xCm-w/2} y={object.yCm-h/2} width={w} height={h} style="stroke" strokeWidth={0.7} color="#2987ca"/>}
 </Group>;
}
function Control({label,onPress,disabled=false}:{label:string;onPress:()=>void;disabled?:boolean}){
 return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={[styles.button,disabled&&styles.disabled]}><Text>{label}</Text></Pressable>;
}
function LibraryItem({asset,onAdd,onDrop}:{asset:PhotoAsset;onAdd:()=>void;onDrop:(x:number,y:number)=>void}){
 const gesture=Gesture.Pan().minDistance(9).runOnJS(true).onEnd(e=>onDrop(e.absoluteX,e.absoluteY));
 return <GestureDetector gesture={gesture}><Pressable onPress={onAdd} style={styles.asset}>
  <Thumbnail source={{uri:asset.uri}} resizeMode="contain" style={styles.thumbnail}/>
  <Text style={styles.assetName}>{asset.label}</Text><Text style={styles.muted}>{asset.widthCm} × {asset.heightCm} cm</Text>
 </Pressable></GestureDetector>;
}
// Mount once per verified account/profile. Repository is injected; never use a
// browser-global draft as the source of truth for private studio data.
export function PhotographicEditor({catalogue,repository}:{catalogue:readonly PhotoAsset[];repository:LayoutRepository}){
 const [layout,setLayout]=useState<Layout|null>(null),[selected,setSelected]=useState<string|null>(null),[zoom,setZoom]=useState(1),[offset,setOffset]=useState({x:0,y:0}),[size,setSize]=useState({w:0,h:0}),[query,setQuery]=useState(''),[category,setCategory]=useState<Category|'all'>('all'),[status,setStatus]=useState('Loading…'),[saving,setSaving]=useState(false);
 const canvasView=useRef<View>(null),panStart=useRef<{id:string|null;x:number;y:number}>({id:null,x:0,y:0}),latest=useRef<Layout|null>(null),mounted=useRef(false);
 const {width}=useWindowDimensions();
 const assets=useMemo(()=>new Map(catalogue.filter(isPhotoAsset).map(a=>[a.id,a])),[catalogue]);
 useEffect(()=>{let active=true;mounted.current=true;setLayout(null);setSelected(null);setStatus('Loading…');repository.load().then(v=>{if(active){const next=validateLayout(v);latest.current=next;setLayout(next);setStatus('');}}).catch(()=>{if(active)setStatus('Unable to open saved layout. No data was overwritten.');});return()=>{active=false;mounted.current=false;latest.current=null;};},[repository]);
 const change=(fn:(v:Layout)=>Layout)=>{if(!latest.current)return;const next=fn(latest.current);latest.current=next;setLayout(next);setStatus('Unsaved changes');};
 const fit=layout&&size.w&&size.h?Math.min(size.w/layout.widthCm,size.h/layout.heightCm):1,scale=fit*zoom;
 const origin={x:(size.w-(layout?.widthCm??0)*scale)/2+offset.x,y:(size.h-(layout?.heightCm??0)*scale)/2+offset.y};
 const toWorld=(x:number,y:number)=>({x:(x-origin.x)/scale,y:(y-origin.y)/scale});
 const addAt=(asset:PhotoAsset,x:number,y:number)=>{if(!layout)return;const id=newId();change(v=>add(v,asset,id,clamp(x,0,v.widthCm),clamp(y,0,v.heightCm)));setSelected(id);};
 const drop=(asset:PhotoAsset,x:number,y:number)=>canvasView.current?.measureInWindow((left,top,w,h)=>{if(x<left||x>left+w||y<top||y>top+h)return;const p=toWorld(x-left,y-top);addAt(asset,p.x,p.y);});
 const tap=Gesture.Tap().runOnJS(true).onEnd(e=>{const l=latest.current;if(!l)return;const p=toWorld(e.x,e.y);setSelected(hit(l,assets,p.x,p.y)?.id??null);});
 const pan=Gesture.Pan().minDistance(3).runOnJS(true).onBegin(e=>{const l=latest.current;if(!l)return;const p=toWorld(e.x,e.y),o=hit(l,assets,p.x,p.y);setSelected(o?.id??null);panStart.current=o?{id:o.id,x:o.xCm,y:o.yCm}:{id:null,x:offset.x,y:offset.y};}).onUpdate(e=>{const s=panStart.current;if(s.id){change(v=>edit(v,s.id!,{xCm:s.x+e.translationX/scale,yCm:s.y+e.translationY/scale}));}else setOffset({x:s.x+e.translationX,y:s.y+e.translationY});});
 const gesture=Gesture.Exclusive(pan,tap);
 const current=layout?.objects.find(o=>o.id===selected),photo=current?assets.get(current.assetId):undefined;
 const adjust=(patch:Partial<Pick<SceneObject,'scale'|'rotationDeg'>>)=>{if(current)change(v=>edit(v,current.id,patch));};
 const save=async()=>{const snapshot=latest.current;if(!snapshot||saving)return;setSaving(true);try{await repository.save(validateLayout(snapshot));if(mounted.current)setStatus(latest.current===snapshot?'Saved':'Unsaved changes');}catch{if(mounted.current)setStatus('Save failed. Your edits are still open.');}finally{if(mounted.current)setSaving(false);}};
 const visible=Array.from(assets.values()).filter(a=>(category==='all'||a.category===category)&&a.label.toLowerCase().includes(query.trim().toLowerCase()));
 return <GestureHandlerRootView style={styles.root}>
  <View style={styles.header}><Text style={styles.title}>My Studio</Text><Text style={styles.muted}>{status}</Text><Control label={saving?'Saving…':'Save'} onPress={()=>void save()} disabled={!layout||saving}/></View>
  {!layout?<Text style={styles.muted}>{status}</Text>:<>
  <View style={[styles.workspace,width<760&&styles.narrow]}>
   <View style={[styles.library,width<760&&styles.mobileLibrary]}>
    <Text style={styles.heading}>Equipment library</Text><TextInput accessibilityLabel="Search equipment" placeholder="Search equipment" value={query} onChangeText={setQuery} style={styles.search}/>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{maxHeight:45}}><Control label="All" onPress={()=>setCategory('all')}/>{Object.entries(groups).map(([k,v])=><Control key={k} label={v} onPress={()=>setCategory(k as Category)}/>)}</ScrollView>
    <ScrollView horizontal={width<760} style={styles.assetList}>
    {visible.map(a=><LibraryItem key={a.id} asset={a} onAdd={()=>addAt(a,layout.widthCm/2,layout.heightCm/2)} onDrop={(x,y)=>drop(a,x,y)}/>)}
    {!visible.length&&<Text style={styles.muted}>No approved frontal photographs in this category yet.</Text>}
    </ScrollView>
   </View>
   <View style={styles.main}>
    <View style={styles.toolbar}><Control label="−" onPress={()=>setZoom(v=>clamp(v/1.25,.5,8))}/><Text>{Math.round(zoom*100)}%</Text><Control label="+" onPress={()=>setZoom(v=>clamp(v*1.25,.5,8))}/><Control label="Fit" onPress={()=>{setZoom(1);setOffset({x:0,y:0});}}/></View>
    <GestureDetector gesture={gesture}><View ref={canvasView} collapsable={false} onLayout={e=>setSize({w:e.nativeEvent.layout.width,h:e.nativeEvent.layout.height})} style={styles.canvas}>
     <Canvas style={StyleSheet.absoluteFill}>
      <Group transform={[{translateX:origin.x},{translateY:origin.y},{scale}]}>
       <Rect x={0} y={0} width={layout.widthCm} height={layout.heightCm} color="#f1efeb"/>
       <Rect x={0} y={layout.heightCm-1} width={layout.widthCm} height={1} color="#a7a49e"/>
       {layout.objects.slice().sort((a,b)=>a.z-b.z).map(o=>{const a=assets.get(o.assetId);return a?<Sprite key={o.id} object={o} asset={a} selected={o.id===selected}/>:null;})}
      </Group>
     </Canvas>
    </View></GestureDetector>
    <Text style={styles.muted}>{layout.widthCm} × {layout.heightCm} cm · Drag photos to arrange; tap library to add.</Text>
    {layout.objects.some(o=>!assets.has(o.assetId))&&<Text style={styles.muted}>Some saved objects lack an approved photo. They are retained but not rendered.</Text>}
    <View style={styles.toolbar}><Text style={styles.heading}>{photo?.label??'Select an object'}</Text>
     <Control label="Smaller" disabled={!current} onPress={()=>current&&adjust({scale:clamp(current.scale/1.1,.05,10)})}/><Control label="Larger" disabled={!current} onPress={()=>current&&adjust({scale:clamp(current.scale*1.1,.05,10)})}/>
     <Control label="↶ 15°" disabled={!current} onPress={()=>current&&adjust({rotationDeg:current.rotationDeg-15})}/><Control label="↷ 15°" disabled={!current} onPress={()=>current&&adjust({rotationDeg:current.rotationDeg+15})}/>
     <Control label="Duplicate" disabled={!current} onPress={()=>{if(current){const id=newId();change(v=>duplicate(v,current.id,id));setSelected(id);}}}/>
     <Control label="Front" disabled={!current} onPress={()=>current&&change(v=>layer(v,current.id,true))}/><Control label="Back" disabled={!current} onPress={()=>current&&change(v=>layer(v,current.id,false))}/>
     <Control label="Remove" disabled={!current} onPress={()=>{if(current){change(v=>remove(v,current.id));setSelected(null);}}}/>
    </View>
   </View>
  </View></>}
 </GestureHandlerRootView>;
}
const styles=StyleSheet.create({root:{flex:1,backgroundColor:'#fff',padding:12},header:{flexDirection:'row',alignItems:'center',gap:12,flexWrap:'wrap'},title:{fontSize:24,fontWeight:'600'},heading:{fontSize:15,fontWeight:'600'},workspace:{flex:1,flexDirection:'row',gap:12,marginTop:12},narrow:{flexDirection:'column'},library:{width:235,borderWidth:1,borderColor:'#d9dee5',padding:10,borderRadius:8},mobileLibrary:{width:'100%',maxHeight:245},assetList:{flex:1},asset:{padding:8,margin:4,borderWidth:1,borderColor:'#e1e4e8',borderRadius:6,width:138},thumbnail:{width:120,height:72},assetName:{fontSize:12,fontWeight:'600'},muted:{fontSize:12,color:'#606973'},main:{flex:1,minWidth:0,gap:8},canvas:{minHeight:300,flex:1,backgroundColor:'#e5e7eb',overflow:'hidden',borderWidth:1,borderColor:'#d3d7dd'},toolbar:{flexDirection:'row',alignItems:'center',flexWrap:'wrap',gap:6},button:{paddingHorizontal:9,paddingVertical:8,borderWidth:1,borderColor:'#d9dee5',borderRadius:5,marginRight:3},disabled:{opacity:.35},search:{borderWidth:1,borderColor:'#d9dee5',padding:8,borderRadius:5,marginVertical:8}});
