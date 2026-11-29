import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  MODUL_DESK, deskSurfaceY, resizeFurniture, STYLES, STATUS_OPTIONS, CONDITION_OPTIONS, FUNCTIONAL_ZONES,
  createId, createStudio, validRoom, sceneObjectStyle, itemVisualSize,
  outOfBoundsObjects, moveFurniture, detachFurniture, detachZone, snapPlacement,
} from './studio-model.js';
import { assess, complements, productPorts } from './studio-compatibility.js';
import { createPortal } from 'react-dom';
import { FURNITURE_FINISHES, ROOM_IMAGES, frontFurnitureImage, frontGearImage, frontGearLookalike } from './studio-art.js';
import './studio-v2.css';

const copy = {
  fr: {
    title: 'Mon Studio', save: 'Enregistrer', saved: 'Enregistré', saving: 'Enregistrement…',
    newStudio: 'Nouveau studio', create: 'Créer', studioName: 'Nom du studio',
    room: 'Dimensions de la pièce', width: 'Largeur (cm)', height: 'Hauteur (cm)', depth: 'Profondeur (cm)',
    template: 'Modèle de départ', custom: 'Personnalisé', style: 'Ambiance',
    furniture: 'Meubles', decor: 'Décor et acoustique', zones: 'Zones', inventory: 'Inventaire',
    selection: 'Sélection', compatibility: 'Compatibilité', addFurniture: 'Ajouter un meuble',
    addDecor: 'Ajouter un élément décoratif', freeZone: 'Zone libre', functionalZone: 'Zone fonctionnelle',
    selectFurniture: 'Choisir un meuble…', selectDecor: 'Choisir un décor…',
    configureRoom: 'Configure d’abord les dimensions de ta pièce pour placer les éléments.',
    roomWarning: 'Certains éléments dépassent les limites de la pièce. Rien n’a été déplacé automatiquement.',
    adjust: 'Repositionner explicitement les éléments', noSelection: 'Sélectionne un élément dans la scène ou l’inventaire.',
    lookalikePhoto: 'Visuel de substitution',
    missingPhoto: 'Photo frontale manquante',
    dragGear: 'Glisser le matériel dans le studio',
    search: 'Rechercher du matériel…', addGear: 'Ajouter du matériel', product: 'Modèle catalogue',
    manual: 'Matériel absent du catalogue', quantity: 'Quantité', brand: 'Fabricant', model: 'Modèle',
    category: 'Catégorie', serial: 'Numéro de série', location: 'Emplacement de rangement',
    status: 'Statut', condition: 'État physique', place: 'Placer dans la scène', removeScene: 'Retirer de la scène',
    retire: 'Retirer du registre', dimensions: 'Dimensions physiques', widthShort: 'Largeur', heightShort: 'Hauteur', depthShort: 'Profondeur',
    dimensionsUnknown: 'Échelle non vérifiée', dimensionsManufacturer: 'Dimensions fabricant', dimensionsUser: 'Dimensions saisies',
    dimensionsEstimated: 'Dimensions estimées', imageIllustration: 'Illustration de remplacement', imagePhoto: 'Photo frontale',
    acquisition: 'Acquisition et garantie', acquiredAt: 'Date d’achat', purchasePrice: 'Prix d’achat', currency: 'Devise',
    supplier: 'Fournisseur', invoice: 'Référence facture', warranty: 'Fin de garantie',
    furnitureName: 'Nom du meuble', finish: 'Finition', color: 'Couleur', surface: 'Surface',
    free: 'Libre', functional: 'Fonctionnelle', function: 'Usage', name: 'Nom',
    widthHeight: 'Dimensions', history: 'Historique du matériel', noHistory: 'Aucun mouvement enregistré.',
    source: 'Source', sourceReview: 'Droits de l’image à vérifier avant diffusion publique.',
    export: 'Exporter CSV', emptyInventory: 'Aucun équipement dans cet inventaire.',
    compatibilityUnknown: 'Données insuffisantes pour confirmer la compatibilité.',
    noComplements: 'Aucun complément confirmé avec les données actuelles.',
    active: 'Actif', archived: 'Archivé', all: 'Tous',
    error: 'Impossible de charger ou sauvegarder Mon Studio.', loading: 'Chargement de Mon Studio…',
    noStudios: 'Crée ton premier studio pour commencer.', roomPresetHint: 'Les dimensions proposées sont des points de départ modifiables.',
    outOfScale: 'Aperçu visuel uniquement : dimensions réelles inconnues.',
    account: 'Compte', delete: 'Supprimer', cancel: 'Annuler', add: 'Ajouter',
    zoneWorkstation: 'Poste de travail', zoneListening: 'Écoute', zoneRecording: 'Enregistrement',
    zoneStorage: 'Rangement', zoneInstruments: 'Instruments', zoneLive: 'Live / répétition',
    furniturePhoto: 'Photo produit', illustration: 'Illustration frontale',
  },
  en: {
    title: 'My Studio', save: 'Save', saved: 'Saved', saving: 'Saving…',
    newStudio: 'New studio', create: 'Create', studioName: 'Studio name',
    room: 'Room dimensions', width: 'Width (cm)', height: 'Height (cm)', depth: 'Depth (cm)',
    template: 'Starting template', custom: 'Custom', style: 'Style',
    furniture: 'Furniture', decor: 'Decor & acoustics', zones: 'Zones', inventory: 'Inventory',
    selection: 'Selection', compatibility: 'Compatibility', addFurniture: 'Add furniture',
    addDecor: 'Add decorative element', freeZone: 'Free zone', functionalZone: 'Functional zone',
    selectFurniture: 'Choose furniture…', selectDecor: 'Choose decor…',
    configureRoom: 'Set your room dimensions before placing objects.',
    roomWarning: 'Some objects are outside the room. Nothing was moved automatically.',
    adjust: 'Explicitly reposition objects', noSelection: 'Select an object in the scene or inventory.',
    lookalikePhoto: 'Representative image',
    missingPhoto: 'Front photo missing',
    dragGear: 'Drag equipment into the studio',
    search: 'Search equipment…', addGear: 'Add equipment', product: 'Catalogue model',
    manual: 'Equipment not in catalogue', quantity: 'Quantity', brand: 'Manufacturer', model: 'Model',
    category: 'Category', serial: 'Serial number', location: 'Storage location',
    status: 'Status', condition: 'Physical condition', place: 'Place in scene', removeScene: 'Remove from scene',
    retire: 'Retire from register', dimensions: 'Physical dimensions', widthShort: 'Width', heightShort: 'Height', depthShort: 'Depth',
    dimensionsUnknown: 'Scale unverified', dimensionsManufacturer: 'Manufacturer dimensions', dimensionsUser: 'User-entered dimensions',
    dimensionsEstimated: 'Estimated dimensions', imageIllustration: 'Replacement illustration', imagePhoto: 'Front photo',
    acquisition: 'Acquisition & warranty', acquiredAt: 'Purchase date', purchasePrice: 'Purchase price', currency: 'Currency',
    supplier: 'Supplier', invoice: 'Invoice reference', warranty: 'Warranty expiry',
    furnitureName: 'Furniture name', finish: 'Finish', color: 'Color', surface: 'Surface',
    free: 'Free', functional: 'Functional', function: 'Purpose', name: 'Name',
    widthHeight: 'Dimensions', history: 'Equipment history', noHistory: 'No movements recorded.',
    source: 'Source', sourceReview: 'Image rights must be checked before public distribution.',
    export: 'Export CSV', emptyInventory: 'No equipment in this inventory.',
    compatibilityUnknown: 'Not enough data to confirm compatibility.',
    noComplements: 'No confirmed complementary products with current data.',
    active: 'Active', archived: 'Archived', all: 'All',
    error: 'Unable to load or save My Studio.', loading: 'Loading My Studio…',
    noStudios: 'Create your first studio to get started.', roomPresetHint: 'Suggested dimensions are editable starting points.',
    outOfScale: 'Visual estimate only: actual dimensions are unknown.',
    account: 'Account', delete: 'Delete', cancel: 'Cancel', add: 'Add',
    zoneWorkstation: 'Workstation', zoneListening: 'Listening', zoneRecording: 'Recording',
    zoneStorage: 'Storage', zoneInstruments: 'Instruments', zoneLive: 'Live / rehearsal',
    furniturePhoto: 'Product photo', illustration: 'Front illustration',
  },
};

const categories = ['interfaces','monitoring','consoles','casques','microphones','midi','keyboards','samplers','instruments','computers','other'];
const currencies = ['EUR','CHF','USD'];
const statusesActive = new Set(['Available','In use','Lent out','Rented out','In repair']);
const statusText = {
  fr: { Available:'Disponible','In use':'Installé','Lent out':'Prêté','Rented out':'Loué','In repair':'En réparation',Sold:'Vendu',Lost:'Perdu',Retired:'Retiré',New:'Neuf',Excellent:'Excellent',Good:'Bon',Fair:'Correct','Needs repair':'À réparer' },
  en: { Available:'Available','In use':'Installed','Lent out':'On loan','Rented out':'Rented','In repair':'In repair',Sold:'Sold',Lost:'Lost',Retired:'Retired',New:'New',Excellent:'Excellent',Good:'Good',Fair:'Fair','Needs repair':'Needs repair' },
};
const fmtDate = (value, locale) => value ? new Date(value).toLocaleDateString(locale || 'fr-FR') : '—';
const money = (minor, currency, locale) => Number.isInteger(minor) ? new Intl.NumberFormat(locale || 'fr-FR',{style:'currency',currency:currency || 'EUR'}).format(minor/100) : '—';
const asNumber = (value) => value === '' || value === null || value === undefined ? null : Number(value);
const labelForZone = (key, t) => {
  const map = {workstation:t.zoneWorkstation,listening:t.zoneListening,recording:t.zoneRecording,storage:t.zoneStorage,instruments:t.zoneInstruments,live:t.zoneLive};
  return map[key] || key;
};

function ProductArt({ src, label, kind = 'other' }) {
  return src
    ? <img className="studio-product-thumb" src={src} alt={label || ''} loading="lazy" />
    : <div className={'studio-product-fallback studio-product-fallback--' + kind} aria-label={label || 'Illustration'}>
        <span className="studio-product-fallback__shape" />
        <span className="studio-product-fallback__label">{label || '—'}</span>
      </div>;
}

function GearArt({ item, product, missingPhoto, lookalikePhoto }) {
  const image = frontGearImage(product);
  if (image) {
    const isLookalike = image === frontGearLookalike(product);
    return <>
      <img className="studio-scene-photo" src={image} alt={isLookalike ? item.name + ' · ' + lookalikePhoto : item.name} loading="lazy" referrerPolicy="no-referrer" />
      {isLookalike && <span className="studio-scale-flag" title={lookalikePhoto} aria-label={lookalikePhoto}>*</span>}
    </>;
  }
  return <span className="studio-missing-photo studio-gear-name">{item.name} · {missingPhoto}</span>;
}

function FurnitureArt({ furniture, missingPhoto }) {
  const filterId = useId();
  const image = frontFurnitureImage(furniture);
  const finish = FURNITURE_FINISHES.find(({key}) => key === furniture.finishKey);
  if (!image) return <span className="studio-missing-photo">{furniture.name} · {missingPhoto}</span>;
  const channel = (hex, offset) => parseInt(hex.slice(offset, offset + 2), 16) / 255;
  const colorRange = (offset) => channel(finish.shadow, offset) + ' ' + channel(finish.light, offset);
  return <>
    {finish && <svg className="studio-finish-filter" aria-hidden="true">
      <defs><filter id={filterId} colorInterpolationFilters="sRGB">
        <feColorMatrix type="saturate" values="0" />
        <feComponentTransfer>
          <feFuncR type="table" tableValues={colorRange(1)} />
          <feFuncG type="table" tableValues={colorRange(3)} />
          <feFuncB type="table" tableValues={colorRange(5)} />
        </feComponentTransfer>
        {finish.key === 'wood' && <>
          <feTurbulence type="fractalNoise" baseFrequency=".018 .56" numOctaves="2" seed="7" result="grain" />
          <feComponentTransfer in="grain" result="softGrain"><feFuncA type="linear" slope=".35" /></feComponentTransfer>
          <feComposite in="softGrain" in2="SourceAlpha" operator="in" result="maskedGrain" />
          <feBlend in2="maskedGrain" in="SourceGraphic" mode="multiply" result="textured" />
          <feColorMatrix in="textured" type="saturate" values="0" />
          <feComponentTransfer>
            <feFuncR type="table" tableValues={colorRange(1)} />
            <feFuncG type="table" tableValues={colorRange(3)} />
            <feFuncB type="table" tableValues={colorRange(5)} />
          </feComponentTransfer>
        </>}
      </filter></defs>
    </svg>}
    <img className="studio-scene-photo studio-furniture-photo" src={image} alt={furniture.name}
      style={finish ? {filter: 'url(#' + filterId + ')'} : undefined} referrerPolicy="no-referrer" />
  </>;
}

function DecorArt({ decor }) {
  return <div className={'studio-decor-art studio-decor-art--' + decor.kind} style={{'--decor-color':decor.color}}>
    {decor.kind === 'wood_slats' && <span className="studio-decor-art__slats" />}
    {decor.kind === 'acoustic_panel' && <span className="studio-decor-art__texture" />}
    {decor.kind === 'led_bar' && <span className="studio-decor-art__glow" />}
    {decor.kind === 'wall_mount' && <span className="studio-decor-art__hook" />}
    {decor.kind === 'ceiling_cloud' && <span className="studio-decor-art__cloud" />}
    {decor.kind === 'window' && <span className="studio-decor-art__glass" />}
    {decor.kind === 'diffuser' && <span className="studio-decor-art__diffuser" />}
    {decor.kind === 'rug' && <span className="studio-decor-art__rug-pattern" />}
  </div>;
}

function RoomEnvironment({ style }) {
  return <img className={'studio-room studio-room--' + style}
    src={ROOM_IMAGES[style] ?? ROOM_IMAGES.minimal} alt="" draggable={false} />;
}

function Field({ label, value, onChange, type = 'text', min, max, step = 'any', placeholder, disabled = false }) {
  return <label className="studio-field">
    <span>{label}</span>
    <input type={type} value={value ?? ''} min={min} max={max} step={step} placeholder={placeholder} disabled={disabled}
      onChange={(event) => onChange(type === 'number' ? asNumber(event.target.value) : event.target.value)} />
  </label>;
}

export default function StudioWorkspace({ identity, locale = 'fr', onSnapshot, onSignIn }) {
  const t = copy[locale] || copy.en;
  const [data,setData] = useState({revision:0,studios:[],items:[],movements:[]});
  const [catalogue,setCatalogue] = useState({products:[],categories:[],sceneCatalog:[],roomTemplates:[]});
  const [gearDrag,setGearDrag] = useState(null);
  const [loading,setLoading] = useState(true);
  const [saving,setSaving] = useState(false);
  const [error,setError] = useState('');
  const [selected,setSelected] = useState(null);
  const [studioId,setStudioId] = useState('');
  const [search,setSearch] = useState('');
  const [statusFilter,setStatusFilter] = useState('all');
  const [showNewStudio,setShowNewStudio] = useState(false);
  const [newName,setNewName] = useState('Mon studio');
  const [newTemplate,setNewTemplate] = useState('standard');
  const [newStyle,setNewStyle] = useState('warm');
  const [customRoom,setCustomRoom] = useState({widthCm:300,heightCm:240,depthCm:300});
  const [gearForm,setGearForm] = useState({productId:'',name:'',brand:'',category:'other',quantity:1,widthCm:'',heightCm:'',depthCm:'',acquiredAt:'',purchasePrice:'',purchaseCurrency:'EUR',supplier:'',invoiceReference:'',warrantyExpiresAt:''});
  const [zoneFunction,setZoneFunction] = useState('workstation');
  const [newZoneName,setNewZoneName] = useState('');
  const sceneRef = useRef(null);
  const dragRef = useRef(null);
  const dragListenersRef = useRef(null);

  const load = async () => {
    setLoading(true); setError('');
    if (!identity.account?.id) { setLoading(false); return; }
    try {
      const result = await identity.studioRequest('GET');
      setData({revision:result.revision ?? 0,studios:result.studios ?? [],items:result.items ?? [],movements:result.movements ?? []});
      setCatalogue(result.catalogue ?? {products:[],categories:[],sceneCatalog:[],roomTemplates:[]});
      const current = (result.studios ?? []).find((s) => !s.archivedAt) || (result.studios ?? [])[0];
      if (current) setStudioId((previous) => previous || current.id);
    } catch (e) {
      setError(e?.message || t.error);
    } finally { setLoading(false); }
  };

  useEffect(() => { void load(); }, [identity.account?.id]);
  useEffect(() => () => dragListenersRef.current?.(), []);
  const studio = data.studios.find((s) => s.id === studioId) || data.studios.find((s) => !s.archivedAt) || null;
  const room = studio?.room || null;
  const itemsForStudio = data.items.filter((item) => item.studioId === studio?.id);
  const activeItems = itemsForStudio.filter((item) => item.status !== 'Retired');
  const furnitureCatalog = catalogue.sceneCatalog.filter((asset) => asset.assetType === 'furniture');
  const decorCatalog = catalogue.sceneCatalog.filter((asset) => asset.assetType === 'decor');
  const selectedItem = selected?.type === 'item' ? data.items.find((item) => item.id === selected.id) : null;
  const selectedFurniture = selected?.type === 'furniture' ? studio?.furniture.find((item) => item.id === selected.id) : null;
  const selectedDecor = selected?.type === 'decor' ? studio?.decor.find((item) => item.id === selected.id) : null;
  const selectedZone = selected?.type === 'zone' ? studio?.zones.find((item) => item.id === selected.id) : null;
  const selectedProduct = selectedItem?.productId ? catalogue.products.find((p) => p.id === selectedItem.productId) : null;
  const selectedAsset = selectedFurniture ? furnitureCatalog.find((a) => a.catalogKey === selectedFurniture.catalogKey) : selectedDecor ? decorCatalog.find((a) => a.catalogKey === selectedDecor.catalogKey) : null;
  const outOfBounds = useMemo(() => studio ? outOfBoundsObjects({...studio,items:itemsForStudio}) : [], [studio,itemsForStudio]);
  const visibleItems = activeItems.filter((item) => {
    const term = search.trim().toLowerCase();
    const matchesText = !term || [item.name,item.brand,item.category,item.serial].join(' ').toLowerCase().includes(term);
    const matchesStatus = statusFilter === 'all' || item.status === statusFilter;
    return matchesText && matchesStatus;
  });

  useEffect(() => {
    if (!onSnapshot) return;
    onSnapshot({owner:identity.account?.id ?? null,profileId:identity.account?.profileId ?? null,studios:identity.account?.id ? data.studios : [],items:identity.account?.id ? data.items : [],studio:studio?.name || null,studioCount:data.studios.length,itemCount:data.items.length,revision:data.revision});
  }, [identity.account?.id,identity.account?.profileId,studio?.name,data.studios,data.items,data.revision,onSnapshot]);

  const updateStudio = (updater) => {
    if (!studio) return;
    setData((previous) => ({...previous,studios:previous.studios.map((entry) => entry.id === studio.id ? (typeof updater === 'function' ? updater(entry) : {...entry,...updater}) : entry)}));
  };
  const updateItem = (id,patch) => setData((previous) => ({...previous,items:previous.items.map((item) => item.id === id ? {...item,...patch} : item)}));

  const save = async () => {
    if (!studio || saving) return;
    setSaving(true); setError('');
    try {
      const result = await identity.studioRequest('POST',{revision:data.revision,studios:data.studios,items:data.items});
      setData((previous) => ({...previous,revision:result.revision ?? previous.revision + 1}));
      await load();
    } catch (e) { setError(e?.message || t.error); }
    finally { setSaving(false); }
  };

  const selectTemplate = (key) => {
    if (key === 'custom') { updateStudio((s) => ({...s,roomTemplate:null,room:s.room || customRoom})); return; }
    const template = catalogue.roomTemplates.find((item) => item.key === key);
    if (!template) return;
    updateStudio((s) => ({...s,roomTemplate:template.key,room:{widthCm:template.widthCm,heightCm:template.heightCm,depthCm:template.depthCm}}));
  };
  const updateRoom = (key,value) => updateStudio((s) => ({...s,room:{...(s.room || customRoom),[key]:value},roomTemplate:null}));
  const updateStyle = (value) => updateStudio((s) => ({...s,style:value,sceneStyle:value}));

  const addStudio = () => {
    const template = catalogue.roomTemplates.find((item) => item.key === newTemplate);
    const roomTemplate = newTemplate === 'custom' ? {...customRoom,key:null} : template;
    const created = createStudio(newName,roomTemplate,newStyle);
    setData((previous) => ({...previous,studios:[...previous.studios,created]}));
    setStudioId(created.id); setSelected(null); setShowNewStudio(false);
    setNewName('Mon studio');
  };

  const addFurniture = (key) => {
    if (!studio || !validRoom(room)) { setError(t.configureRoom); return; }
    const asset = furnitureCatalog.find((entry) => entry.catalogKey === key);
    if (!asset) return;
    const furniture = {
      id:createId(),kind:asset.kind,name:asset.label,color:'#292d31',catalogKey:asset.catalogKey,
      xCm:Math.max(0,(room.widthCm-asset.defaultWidthCm)/2),yCm:Math.max(0,room.heightCm * 0.93 - asset.defaultHeightCm),
      widthCm:asset.defaultWidthCm,heightCm:asset.defaultHeightCm,depthCm:asset.defaultDepthCm,
      finishKey:null,finishColor:null,scaleStatus:'manufacturer',
    };
    updateStudio((s) => ({...s,furniture:[...s.furniture,furniture]}));
    setSelected({type:'furniture',id:furniture.id});
  };

  const addDecor = (key) => {
    if (!studio || !validRoom(room)) { setError(t.configureRoom); return; }
    const asset = decorCatalog.find((entry) => entry.catalogKey === key);
    if (!asset) return;
    const xCm = Math.max(0,(room.widthCm-asset.defaultWidthCm)/2);
    const yCm = asset.surface === 'floor' ? Math.max(0,room.heightCm-asset.defaultHeightCm) : asset.surface === 'ceiling' ? 0 : Math.max(5,(room.heightCm-asset.defaultHeightCm)/3);
    const decor = {id:createId(),catalogKey:asset.catalogKey,kind:asset.kind,name:asset.label,surface:asset.surface,color:asset.kind==='led_bar'?'#19c8ef':'#b68b58',finishKey:asset.finishOptions?.[0] || null,xCm,yCm,widthCm:asset.defaultWidthCm,heightCm:asset.defaultHeightCm,depthCm:asset.defaultDepthCm};
    updateStudio((s) => ({...s,decor:[...s.decor,decor]}));
    setSelected({type:'decor',id:decor.id});
  };

  const addZone = (type) => {
    if (!studio || !validRoom(room)) { setError(t.configureRoom); return; }
    const fn = type === 'functional' ? zoneFunction : null;
    const name = type === 'functional' ? labelForZone(fn,t) : (newZoneName.trim() || 'Zone libre');
    const zone = {id:createId(),type,functionKey:fn,name,color:type==='functional'?'#b98d52':'#6d8fa8',xCm:24,yCm:Math.max(0,room.heightCm-120),widthCm:140,heightCm:95};
    updateStudio((s) => ({...s,zones:[...s.zones,zone]}));
    setSelected({type:'zone',id:zone.id});
  };

  const updateFurniture = (id,patch) => {
    setData((previous) => {
      const currentStudio = previous.studios.find((s) => s.id === studio?.id);
      const old = currentStudio?.furniture.find((f) => f.id === id);
      if (!old) return previous;
      const dimension = ['widthCm','heightCm','depthCm'].find((key) => key in patch);
      const next = dimension ? resizeFurniture(old, dimension, patch[dimension]) : {...old,...patch};
      const items = moveFurniture(old,next,previous.items);
      return {...previous,items,studios:previous.studios.map((s) => s.id === studio.id ? {...s,furniture:s.furniture.map((f) => f.id === id ? next : f)} : s)};
    });
  };
  const removeFurniture = (id) => {
    updateStudio((s) => ({...s,furniture:s.furniture.filter((f) => f.id !== id)}));
    setData((previous) => ({...previous,items:detachFurniture(previous.items,id)}));
    setSelected(null);
  };
  const removeZone = (id) => {
    updateStudio((s) => ({...s,zones:s.zones.filter((z) => z.id !== id)}));
    setData((previous) => ({...previous,items:detachZone(previous.items,id)}));
    setSelected(null);
  };
  const removeDecor = (id) => { updateStudio((s) => ({...s,decor:s.decor.filter((d) => d.id !== id)})); setSelected(null); };

  const placeItem = (item) => {
    if (!validRoom(room)) { setError(t.configureRoom); return; }
    const product = catalogue.products.find((p) => p.id === item.productId);
    const size = itemVisualSize(item,product);
    const placement = {
      xCm:Math.max(0,(room.widthCm-size.widthCm)/2),
      yCm:Math.max(0,(room.heightCm-size.heightCm)/2),
      widthCm:size.widthCm,heightCm:size.heightCm,anchorId:null,zoneId:null,
      visualEstimate:size.status === 'unknown',
    };
    const desk = studio.furniture.find((f) => f.catalogKey === MODUL_DESK && f.widthCm >= size.widthCm);
    if (desk && deskSurfaceY(desk) >= size.heightCm) {
      placement.xCm = desk.xCm + (desk.widthCm - size.widthCm) / 2;
      placement.yCm = deskSurfaceY(desk) - size.heightCm;
      placement.anchorId = desk.id;
    }
    updateItem(item.id,{placement});
    setSelected({type:'item',id:item.id});
  };
  const removeItemFromScene = (item) => { updateItem(item.id,{placement:null}); };
  const retireItem = (item) => { updateItem(item.id,{status:'Retired',placement:null,archivedAt:new Date().toISOString().slice(0,10)}); setSelected(null); };

  const startDrag = (event,type,id) => {
    if (!room || !sceneRef.current || event.button !== 0 || dragListenersRef.current) return;
    event.preventDefault(); event.stopPropagation();
    const rect = sceneRef.current.getBoundingClientRect();
    let object;
    if (type === 'furniture') object = studio.furniture.find((x) => x.id === id);
    if (type === 'decor') object = studio.decor.find((x) => x.id === id);
    if (type === 'zone') object = studio.zones.find((x) => x.id === id);
    if (type === 'item') object = data.items.find((x) => x.id === id)?.placement;
    if (!object) return;
    dragRef.current = {type,id,startX:event.clientX,startY:event.clientY,rect,initial:{...object}};
    setSelected({type,id});
    const onMove = (moveEvent) => moveDrag(moveEvent);
    const onUp = () => endDrag();
    window.addEventListener('pointermove',onMove);
    window.addEventListener('pointerup',onUp);
    window.addEventListener('pointercancel',onUp);
    dragListenersRef.current = () => {
      window.removeEventListener('pointermove',onMove);
      window.removeEventListener('pointerup',onUp);
      window.removeEventListener('pointercancel',onUp);
    };
  };
  const moveDrag = (event) => {
    const drag = dragRef.current;
    if (!drag || !room) return;
    const dx = (event.clientX-drag.startX)/drag.rect.width*room.widthCm;
    const dy = (event.clientY-drag.startY)/drag.rect.height*room.heightCm;
    const next = {...drag.initial,xCm:Math.max(0,drag.initial.xCm+dx),yCm:Math.max(0,drag.initial.yCm+dy)};
    if (drag.type === 'furniture') {
      setData((previous) => {
        const s = previous.studios.find((entry) => entry.id === studio?.id);
        const old = s?.furniture.find((f) => f.id === drag.id);
        if (!old) return previous;
        const clamped = {...next,xCm:Math.min(next.xCm,Math.max(0,room.widthCm-old.widthCm)),yCm:Math.min(next.yCm,Math.max(0,room.heightCm-old.heightCm))};
        return {...previous,items:moveFurniture(old,clamped,previous.items),studios:previous.studios.map((entry) => entry.id === studio.id ? {...entry,furniture:entry.furniture.map((f) => f.id === drag.id ? clamped : f)} : entry)};
      });
    } else if (drag.type === 'item') {
      setData((previous) => ({...previous,items:previous.items.map((item) => item.id === drag.id ? {...item,placement:{...item.placement,xCm:next.xCm,yCm:next.yCm}} : item)}));
    } else if (drag.type === 'zone') {
      updateStudio((s) => ({...s,zones:s.zones.map((z) => z.id === drag.id ? next : z)}));
    } else if (drag.type === 'decor') {
      updateStudio((s) => ({...s,decor:s.decor.map((d) => d.id === drag.id ? next : d)}));
    }
  };
  const endDrag = () => {
    const drag = dragRef.current;
    dragRef.current = null;
    dragListenersRef.current?.();
    dragListenersRef.current = null;
    if (!drag || drag.type !== 'item') return;
    setData((previous) => {
      const item = previous.items.find((entry) => entry.id === drag.id);
      const currentStudio = previous.studios.find((entry) => entry.id === studio?.id);
      if (!item?.placement || !currentStudio) return previous;
      const snapped = snapPlacement(item.placement,currentStudio.furniture,currentStudio.zones);
      return {...previous,items:previous.items.map((entry) => entry.id === drag.id ? {...entry,placement:snapped} : entry)};
    });
  };

  const adjustOutOfBounds = () => {
    if (!validRoom(room) || !studio) return;
    const clampObject = (object) => {
      const widthCm = object.widthCm;
      const heightCm = object.heightCm;
      return {...object,widthCm,heightCm,xCm:Math.max(0,Math.min(object.xCm,room.widthCm-widthCm)),yCm:Math.max(0,Math.min(object.yCm,room.heightCm-heightCm))};
    };
    setData((previous) => ({
      ...previous,
      studios:previous.studios.map((s) => s.id === studio.id ? {...s,furniture:s.furniture.map(clampObject),zones:s.zones.map(clampObject),decor:s.decor.map((d) => d.surface === 'wall' ? clampObject(d) : d)} : s),
      items:previous.items.map((item) => item.studioId === studio.id && item.placement ? {...item,placement:clampObject(item.placement)} : item),
    }));
  };

  const makeGear = (quantity) => {
    if (!studio) return [];
    const product = catalogue.products.find((p) => String(p.id) === String(gearForm.productId));
    const name = product?.model || gearForm.name.trim();
    if (!name) return [];
    const widthCm = asNumber(gearForm.widthCm) ?? product?.dimensions?.widthCm ?? null;
    const heightCm = asNumber(gearForm.heightCm) ?? product?.dimensions?.heightCm ?? null;
    const depthCm = asNumber(gearForm.depthCm) ?? product?.dimensions?.depthCm ?? null;
    const manufacturerDimensions = product?.dimensionsStatus === 'manufacturer' &&
      Number(gearForm.widthCm) === product.dimensions?.widthCm &&
      Number(gearForm.heightCm) === product.dimensions?.heightCm &&
      (gearForm.depthCm === '' || Number(gearForm.depthCm) === product.dimensions?.depthCm);
    const dimensionsStatus = widthCm && heightCm ? (manufacturerDimensions ? 'manufacturer' : 'user') : 'unknown';
    const purchasePriceMinor = gearForm.purchasePrice === '' ? null : Math.max(0,Math.round(Number(gearForm.purchasePrice)*100));
    return Array.from({length:quantity},()=>({
      id:createId(),studioId:studio.id,productId:product?.id || null,
      name,brand:product?.brand || gearForm.brand.trim(),category:product?.category || gearForm.category,
      serial:'',location:studio.locations?.[0] || '',condition:'Good',status:'Available',
      ports:product?.specs?.ports || productPorts(product) || {},
      placement:null,widthCm,heightCm,depthCm,dimensionsStatus,
      dimensionsSourceUrl:product?.dimensionsSourceUrl || null,dimensionsSourceName:product?.dimensionsSourceName || null,
      sceneImageUrl:product?.sceneImage || null,sceneImageKind:product?.sceneImageKind || null,
      acquiredAt:gearForm.acquiredAt || null,purchasePriceMinor,purchaseCurrency:gearForm.purchaseCurrency || 'EUR',
      supplier:gearForm.supplier.trim(),invoiceReference:gearForm.invoiceReference.trim(),
      warrantyExpiresAt:gearForm.warrantyExpiresAt || null,archivedAt:null,
    }));
  };

  const addGear = () => {
    const created = makeGear(Math.max(1,Math.min(50,Number(gearForm.quantity)||1)));
    if (!created.length) return;
    setData((previous) => ({...previous,items:[...previous.items,...created]}));
    setGearForm({productId:'',name:'',brand:'',category:'other',quantity:1,widthCm:'',heightCm:'',depthCm:'',acquiredAt:'',purchasePrice:'',purchaseCurrency:'EUR',supplier:'',invoiceReference:'',warrantyExpiresAt:''});
    setSelected({type:'item',id:created[0].id});
  };

  const formProduct = catalogue.products.find((p) => String(p.id) === String(gearForm.productId));
  const fixedGearDimensions = formProduct?.dimensionsStatus === 'manufacturer';

  const startGearDrag = (event, item, product, isNew = false) => {
    if (!item || !roomReady || event.button !== 0 || dragListenersRef.current) return;
    event.preventDefault();
    const pointerId = event.pointerId;
    const size = itemVisualSize(item,product);
    const label = item.name;
    const image = frontGearImage(product);
    let point = {x:event.clientX,y:event.clientY};
    let frame;
    const move = (next) => {
      if (next.pointerId !== pointerId) return;
      point = {x:next.clientX,y:next.clientY};
      const rect = sceneRef.current?.getBoundingClientRect();
      setGearDrag({label,image,...point,width:rect ? size.widthCm / room.widthCm * rect.width : undefined});
    };
    const scroll = () => {
      const edge = 72;
      const up = Math.max(0,edge-point.y);
      const down = Math.max(0,point.y-window.innerHeight+edge);
      if (up || down) window.scrollBy({top:(down-up)*0.25,behavior:'instant'});
      frame = requestAnimationFrame(scroll);
    };
    const cleanup = () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove',move);
      window.removeEventListener('pointerup',drop);
      window.removeEventListener('pointercancel',cancel);
      window.removeEventListener('blur',cancel);
      window.removeEventListener('keydown',escape);
      dragListenersRef.current = null;
    };
    const cancel = (next) => {
      if (next.pointerId !== undefined && next.pointerId !== pointerId) return;
      cleanup();
      setGearDrag(null);
    };
    const escape = (next) => { if (next.key === 'Escape') cancel(next); };
    const drop = (next) => {
      if (next.pointerId !== pointerId) return;
      cancel(next);
      const rect = sceneRef.current?.getBoundingClientRect();
      if (!rect || next.clientX < rect.left || next.clientX > rect.right ||
          next.clientY < rect.top || next.clientY > rect.bottom) return;
      const clamp = (position, limit, length) => Math.max(0,Math.min(position,limit-length));
      const placement = snapPlacement({
        xCm:clamp((next.clientX-rect.left)/rect.width*room.widthCm-size.widthCm/2,room.widthCm,size.widthCm),
        yCm:clamp((next.clientY-rect.top)/rect.height*room.heightCm-size.heightCm/2,room.heightCm,size.heightCm),
        widthCm:size.widthCm,heightCm:size.heightCm,visualEstimate:size.status==='unknown',
      },studio.furniture,studio.zones);
      if (isNew) setData((previous)=>({...previous,items:[...previous.items,{...item,placement}]}));
      else updateItem(item.id,{placement});
      setSelected({type:'item',id:item.id});
    };
    dragListenersRef.current = cleanup;
    window.addEventListener('pointermove',move);
    window.addEventListener('pointerup',drop);
    window.addEventListener('pointercancel',cancel);
    window.addEventListener('blur',cancel);
    window.addEventListener('keydown',escape);
    move(event);
    frame = requestAnimationFrame(scroll);
  };

  const changeProduct = (productId) => {
    const product = catalogue.products.find((p) => String(p.id) === String(productId));
    setGearForm((previous) => ({...previous,productId,name:product?.model || '',brand:product?.brand || '',category:product?.category || 'other',widthCm:product?.dimensions?.widthCm ?? '',heightCm:product?.dimensions?.heightCm ?? '',depthCm:product?.dimensions?.depthCm ?? ''}));
  };

  const exportCSV = () => {
    const rows = [['Nom','Fabricant','Modèle','Catégorie','N° série','Statut','État','Largeur cm','Hauteur cm','Profondeur cm','Échelle','Date achat','Prix minoré','Devise','Fournisseur','Facture','Garantie','Emplacement']];
    for (const item of itemsForStudio) rows.push([item.name,item.brand,item.name,item.category,item.serial,item.status,item.condition,item.widthCm ?? '',item.heightCm ?? '',item.depthCm ?? '',item.dimensionsStatus,item.acquiredAt ?? '',item.purchasePriceMinor ?? '',item.purchaseCurrency ?? '',item.supplier ?? '',item.invoiceReference ?? '',item.warrantyExpiresAt ?? '',item.location ?? '']);
    const csv = rows.map((row) => row.map((value) => '"' + String(value ?? '').replaceAll('"','""') + '"').join(';')).join('\n');
    const blob = new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'});
    const url = URL.createObjectURL(blob); const anchor = document.createElement('a');
    anchor.href=url;anchor.download='jenlow-mon-studio-inventaire.csv';anchor.click();URL.revokeObjectURL(url);
  };

  if (identity.busy || loading) return <div className="studio-loading" role="status">{t.loading}</div>;
  if (!identity.account?.id) return <section className="studio-workspace"><h1>{t.title}</h1><div className="studio-empty-state"><h2>{locale==='fr'?'Connecte-toi pour ouvrir ton studio':'Sign in to open your studio'}</h2><p>{locale==='fr'?'Ton matériel et tes studios sont sauvegardés dans ton compte JenLow Tools.':'Your equipment and studios are saved in your JenLow Tools account.'}</p><button type="button" className="studio-button studio-button--primary" onClick={onSignIn}>{locale==='fr'?'Se connecter':'Sign in'}</button></div></section>;
  if (error && !data.studios.length) return <div className="studio-error" role="alert">{error}</div>;

  const roomReady = validRoom(room);
  const currentStyle = studio?.sceneStyle || studio?.style || 'minimal';
  const movementsForItem = (id) => data.movements.filter((movement) => movement.itemId === id).slice(0,12);
  const selectedComplements = selectedItem ? complements(selectedItem,catalogue.products,new Set(itemsForStudio.map((item) => item.productId).filter(Boolean))) : [];
  const selectedConnections = selectedItem ? itemsForStudio.filter((item) => item.id !== selectedItem.id && item.status !== 'Retired').map((item) => ({item,result:assess(selectedItem,item)})) : [];

  return <main className="studio-workspace">
    <header className="studio-page-header">
      <div><p className="studio-eyebrow">JENLOW TOOLS / MON STUDIO</p><h1>{t.title}</h1><p className="studio-subtitle">{identity.account?.email || ''}</p></div>
      <div className="studio-header-actions">
        <button type="button" className="studio-button studio-button--secondary" onClick={exportCSV} disabled={!studio}>{t.export}</button>
        <button type="button" className="studio-button studio-button--primary" onClick={save} disabled={!studio || saving}>{saving?t.saving:t.save}</button>
      </div>
    </header>
    {error && <div className="studio-inline-error" role="alert">{error}</div>}

    <section className="studio-toolbar">
      <div className="studio-toolbar__row">
        <div className="studio-studio-tabs">
          {data.studios.filter((s) => !s.archivedAt).map((s) => <button key={s.id} type="button" className={s.id===studio?.id?'is-active':''} onClick={()=>{setStudioId(s.id);setSelected(null);}}>{s.name}</button>)}
          <button type="button" className="studio-button studio-button--small" onClick={()=>setShowNewStudio((v)=>!v)}>+ {t.newStudio}</button>
        </div>
      </div>
      {showNewStudio && <div className="studio-new-studio">
        <Field label={t.studioName} value={newName} onChange={setNewName} />
        <label className="studio-field"><span>{t.template}</span><select value={newTemplate} onChange={(e)=>setNewTemplate(e.target.value)}>
          {catalogue.roomTemplates.map((template)=><option key={template.key} value={template.key}>{template.label} — {template.widthCm} × {template.heightCm} × {template.depthCm} cm</option>)}
          <option value="custom">{t.custom}</option>
        </select></label>
        <label className="studio-field"><span>{t.style}</span><select value={newStyle} onChange={(e)=>setNewStyle(e.target.value)}>{STYLES.map((style)=><option key={style.key} value={style.key}>{style.label}</option>)}</select></label>
        {newTemplate==='custom' && <div className="studio-room-inputs">
          <Field label={t.width} type="number" value={customRoom.widthCm} min={120} max={2000} onChange={(v)=>setCustomRoom((p)=>({...p,widthCm:v}))}/>
          <Field label={t.height} type="number" value={customRoom.heightCm} min={180} max={1000} onChange={(v)=>setCustomRoom((p)=>({...p,heightCm:v}))}/>
          <Field label={t.depth} type="number" value={customRoom.depthCm} min={100} max={2000} onChange={(v)=>setCustomRoom((p)=>({...p,depthCm:v}))}/>
        </div>}
        <button type="button" className="studio-button studio-button--primary" onClick={addStudio}>{t.create}</button>
      </div>}
      {studio && <div className="studio-toolbar__row studio-room-toolbar">
        <Field label={t.studioName} value={studio.name} onChange={(value)=>updateStudio({name:value})}/>
        <label className="studio-field"><span>{t.style}</span><select value={currentStyle} onChange={(e)=>updateStyle(e.target.value)}>{STYLES.map((style)=><option key={style.key} value={style.key}>{style.label}</option>)}</select></label>
        <label className="studio-field"><span>{t.template}</span><select value={studio.roomTemplate || 'custom'} onChange={(e)=>selectTemplate(e.target.value)}>
          <option value="custom">{t.custom}</option>{catalogue.roomTemplates.map((template)=><option key={template.key} value={template.key}>{template.label}</option>)}
        </select></label>
        <div className="studio-room-inputs">
          <Field label={t.width} type="number" min={120} max={2000} value={room?.widthCm ?? ''} onChange={(v)=>updateRoom('widthCm',v)}/>
          <Field label={t.height} type="number" min={180} max={1000} value={room?.heightCm ?? ''} onChange={(v)=>updateRoom('heightCm',v)}/>
          <Field label={t.depth} type="number" min={100} max={2000} value={room?.depthCm ?? ''} onChange={(v)=>updateRoom('depthCm',v)}/>
        </div>
      </div>}
      {studio && <div className="studio-toolbar__row studio-add-toolbar">
        <label className="studio-field studio-field--inline"><span>{t.furniture}</span><select value="" onChange={(e)=>{if(e.target.value)addFurniture(e.target.value);}}>
          <option value="">{t.selectFurniture}</option>{furnitureCatalog.map((asset)=><option key={asset.catalogKey} value={asset.catalogKey}>{asset.label}</option>)}
        </select></label>
        <label className="studio-field studio-field--inline"><span>{t.decor}</span><select value="" onChange={(e)=>{if(e.target.value)addDecor(e.target.value);}}>
          <option value="">{t.selectDecor}</option>{decorCatalog.map((asset)=><option key={asset.catalogKey} value={asset.catalogKey}>{asset.label}</option>)}
        </select></label>
        <button type="button" className="studio-button studio-button--secondary" onClick={()=>addZone('free')}>+ {t.freeZone}</button>
        <div className="studio-zone-add">
          <select value={zoneFunction} onChange={(e)=>setZoneFunction(e.target.value)} aria-label={t.function}>{FUNCTIONAL_ZONES.map((z)=><option key={z.key} value={z.key}>{labelForZone(z.key,t)}</option>)}</select>
          <button type="button" className="studio-button studio-button--secondary" onClick={()=>addZone('functional')}>+ {t.functionalZone}</button>
        </div>
      </div>}
    </section>

    {gearDrag && createPortal(
      <div className={'studio-gear-drag-preview'+(gearDrag.image?' has-cutout':'')} style={{left:gearDrag.x,top:gearDrag.y,width:gearDrag.width}} aria-hidden="true">
        {gearDrag.image ? <img src={gearDrag.image} alt="" draggable={false}/> : gearDrag.label}
      </div>, document.body
    )}
    {!studio ? <section className="studio-empty-state"><h2>{t.noStudios}</h2><button className="studio-button studio-button--primary" onClick={()=>setShowNewStudio(true)}>+ {t.newStudio}</button></section> : <>
      {!roomReady && <div className="studio-room-required" role="status">{t.configureRoom}</div>}
      {outOfBounds.length>0 && <div className="studio-room-warning" role="alert"><span>{t.roomWarning} ({outOfBounds.length})</span><button type="button" onClick={adjustOutOfBounds}>{t.adjust}</button></div>}
      <section className="studio-scene-wrap">
        <div className="studio-scene-meta"><span>{studio.name}</span><span>{roomReady ? room.widthCm+' × '+room.heightCm+' × '+room.depthCm+' cm' : t.custom}</span></div>
        <div ref={sceneRef} className={'studio-scene studio-scene--'+currentStyle+(gearDrag?' is-drop-target':'')} style={{aspectRatio:roomReady ? room.widthCm+' / '+room.heightCm : '5 / 3','--studio-ratio':roomReady ? room.widthCm/room.heightCm : 5/3}}
          >
          <RoomEnvironment style={currentStyle}/>
          {studio.zones.map((zone)=><button key={zone.id} type="button" className={'studio-scene-object studio-scene-zone '+(selected?.id===zone.id?'is-selected':'')+(outOfBounds.some((o)=>o.id===zone.id)?' is-out-of-bounds':'')}
            style={{...sceneObjectStyle(zone,room), '--zone-color':zone.color}} onPointerDown={(e)=>startDrag(e,'zone',zone.id)} onClick={()=>setSelected({type:'zone',id:zone.id})}>
            <span>{zone.name}</span><small>{zone.type==='functional'?labelForZone(zone.functionKey,t):t.free}</small>
          </button>)}
          {studio.decor.map((decor)=><button key={decor.id} type="button" className={'studio-scene-object studio-scene-decor '+(selected?.id===decor.id?'is-selected':'')+(outOfBounds.some((o)=>o.id===decor.id)?' is-out-of-bounds':'')}
            style={{...sceneObjectStyle(decor,room),'--decor-color':decor.color}} onPointerDown={(e)=>startDrag(e,'decor',decor.id)} onClick={()=>setSelected({type:'decor',id:decor.id})}>
            <DecorArt decor={decor}/><span className="studio-scene-object__label">{decor.name}</span>
          </button>)}
          {studio.furniture.map((furniture)=><button key={furniture.id} type="button" className={'studio-scene-object studio-scene-furniture '+(selected?.id===furniture.id?'is-selected':'')+(outOfBounds.some((o)=>o.id===furniture.id)?' is-out-of-bounds':'')}
            style={sceneObjectStyle(furniture,room)} onPointerDown={(e)=>startDrag(e,'furniture',furniture.id)} onClick={()=>setSelected({type:'furniture',id:furniture.id})}>
            <FurnitureArt missingPhoto={t.missingPhoto} furniture={furniture}/><span className="studio-scene-object__label">{furniture.name}</span>
          </button>)}
          {itemsForStudio.filter((item)=>item.placement && item.status!=='Retired' && item.status!=='Sold' && item.status!=='Lost').map((item)=>{
            const product=catalogue.products.find((p)=>p.id===item.productId);
            const p=item.placement;
            return <button key={item.id} type="button" className={'studio-scene-object studio-scene-gear '+(selected?.id===item.id?'is-selected':'')+(outOfBounds.some((o)=>o.id===item.id)?' is-out-of-bounds':'')}
              style={sceneObjectStyle({xCm:p.xCm,yCm:p.yCm,widthCm:p.widthCm,heightCm:p.heightCm},room)} onPointerDown={(e)=>startDrag(e,'item',item.id)} onClick={()=>setSelected({type:'item',id:item.id})}>
              <GearArt missingPhoto={t.missingPhoto} lookalikePhoto={t.lookalikePhoto} item={item} product={product}/><span className="studio-scene-object__label">{item.name}</span>
              {item.dimensionsStatus==='unknown' && <span className="studio-scale-flag">≈</span>}
            </button>;
          })}
          {!roomReady && <div className="studio-scene-overlay"><strong>{t.room}</strong><span>{t.width} · {t.height} · {t.depth}</span></div>}
        </div>
        <p className="studio-scene-help">Déplace les éléments à la souris ou au toucher. Les équipements accrochés à un meuble suivent son déplacement sans être redimensionnés.</p>
      </section>

      <section className="studio-workspace-columns">
        <div className="studio-panel studio-inventory-panel">
          <div className="studio-panel-heading"><h2>{t.inventory} <span>{itemsForStudio.length}</span></h2><button type="button" className="studio-text-button" onClick={exportCSV}>{t.export}</button></div>
          <div className="studio-inventory-filters">
            <input value={search} onChange={(e)=>setSearch(e.target.value)} placeholder={t.search}/>
            <select value={statusFilter} onChange={(e)=>setStatusFilter(e.target.value)}><option value="all">{t.all}</option>{STATUS_OPTIONS.map((s)=><option key={s} value={s}>{statusText[locale]?.[s] || s}</option>)}</select>
          </div>
          <div className="studio-add-gear">
            <h3>{t.addGear}</h3>
            <label className="studio-field"><span>{t.product}</span><select value={gearForm.productId} onChange={(e)=>changeProduct(e.target.value)}><option value="">{t.manual}</option>{catalogue.products.map((p)=><option key={p.id} value={p.id}>{p.brand} — {p.model}</option>)}</select></label>
            {formProduct && roomReady && <div className="studio-catalogue-drag">
              <div className="studio-gear-grab" title={t.dragGear}
                onPointerDown={(event)=>startGearDrag(event,makeGear(1)[0],formProduct,true)}>
                <ProductArt src={frontGearImage(formProduct) || formProduct.image} label={formProduct.model} kind={formProduct.category}/>
              </div>
              <small>{t.dragGear}</small>
            </div>}
            {!gearForm.productId && <>
              <Field label={t.model} value={gearForm.name} onChange={(v)=>setGearForm((p)=>({...p,name:v}))}/>
              <Field label={t.brand} value={gearForm.brand} onChange={(v)=>setGearForm((p)=>({...p,brand:v}))}/>
              <label className="studio-field"><span>{t.category}</span><select value={gearForm.category} onChange={(e)=>setGearForm((p)=>({...p,category:e.target.value}))}>{categories.map((c)=><option key={c} value={c}>{c}</option>)}</select></label>
            </>}
            <Field label={t.quantity} type="number" min={1} max={50} value={gearForm.quantity} onChange={(v)=>setGearForm((p)=>({...p,quantity:v||1}))}/>
            <details className="studio-details"><summary>{t.dimensions}</summary>
              <div className="studio-room-inputs">
                <Field label={t.widthShort+' (cm)'} type="number" min={0.1} disabled={fixedGearDimensions} value={gearForm.widthCm} onChange={(v)=>setGearForm((p)=>({...p,widthCm:v??''}))}/>
                <Field label={t.heightShort+' (cm)'} type="number" min={0.1} disabled={fixedGearDimensions} value={gearForm.heightCm} onChange={(v)=>setGearForm((p)=>({...p,heightCm:v??''}))}/>
                <Field label={t.depthShort+' (cm)'} type="number" min={0.1} disabled={fixedGearDimensions} value={gearForm.depthCm} onChange={(v)=>setGearForm((p)=>({...p,depthCm:v??''}))}/>
              </div>
              {gearForm.productId && <p className="studio-help-note">{catalogue.products.find((p)=>String(p.id)===String(gearForm.productId))?.dimensionsStatus==='manufacturer'?t.dimensionsManufacturer:t.dimensionsUnknown}</p>}
            </details>
            <details className="studio-details"><summary>{t.acquisition}</summary>
              <div className="studio-form-grid">
                <Field label={t.acquiredAt} type="date" value={gearForm.acquiredAt} onChange={(v)=>setGearForm((p)=>({...p,acquiredAt:v}))}/>
                <Field label={t.purchasePrice} type="number" min={0} step="0.01" value={gearForm.purchasePrice} onChange={(v)=>setGearForm((p)=>({...p,purchasePrice:v??''}))}/>
                <label className="studio-field"><span>{t.currency}</span><select value={gearForm.purchaseCurrency} onChange={(e)=>setGearForm((p)=>({...p,purchaseCurrency:e.target.value}))}>{currencies.map((c)=><option key={c}>{c}</option>)}</select></label>
                <Field label={t.supplier} value={gearForm.supplier} onChange={(v)=>setGearForm((p)=>({...p,supplier:v}))}/>
                <Field label={t.invoice} value={gearForm.invoiceReference} onChange={(v)=>setGearForm((p)=>({...p,invoiceReference:v}))}/>
                <Field label={t.warranty} type="date" value={gearForm.warrantyExpiresAt} onChange={(v)=>setGearForm((p)=>({...p,warrantyExpiresAt:v}))}/>
              </div>
            </details>
            <button type="button" className="studio-button studio-button--primary studio-button--full" onClick={addGear} disabled={!gearForm.productId&&!gearForm.name.trim()}>{t.add}</button>
          </div>
          <div className="studio-inventory-list">
            {visibleItems.length===0 ? <p className="studio-empty-note">{t.emptyInventory}</p> : visibleItems.map((item)=>{
              const product=catalogue.products.find((p)=>p.id===item.productId);
              return <div key={item.id} className={'studio-inventory-item '+(selected?.id===item.id?'is-selected':'')+(item.status==='Retired'?' is-archived':'')} onClick={()=>setSelected({type:'item',id:item.id})}>
                <div className={roomReady && statusesActive.has(item.status) ? 'studio-gear-grab' : undefined}
                  title={roomReady && statusesActive.has(item.status) ? t.dragGear : undefined}
                  onPointerDown={(event)=>{if (statusesActive.has(item.status)) startGearDrag(event,item,product);}}>
                  <ProductArt src={product?.image || item.sceneImageUrl} label={item.name} kind={item.category}/>
                </div>
                <div className="studio-inventory-item__copy"><strong>{item.brand ? item.brand+' ' : ''}{item.name}</strong><small>{statusText[locale]?.[item.status] || item.status} · {statusText[locale]?.[item.condition] || item.condition}</small><small>{item.widthCm&&item.heightCm?item.widthCm+' × '+item.heightCm+' cm':t.dimensionsUnknown}</small></div>
                <div className="studio-inventory-item__actions">
                  {!item.placement && statusesActive.has(item.status) && <button type="button" onClick={(e)=>{e.stopPropagation();placeItem(item);}}>{t.place}</button>}
                </div>
              </div>;
            })}
          </div>
        </div>

        <div className="studio-panel studio-selection-panel">
          <div className="studio-panel-heading"><h2>{t.selection}</h2></div>
          {!selected && <p className="studio-empty-note">{t.noSelection}</p>}
          {selectedItem && <div className="studio-selection-content">
            <ProductArt src={selectedProduct?.image || selectedItem.sceneImageUrl} label={selectedItem.name} kind={selectedItem.category}/>
            <h3>{selectedItem.brand ? selectedItem.brand+' ' : ''}{selectedItem.name}</h3>
            <div className="studio-form-grid">
              <Field label={t.serial} value={selectedItem.serial} onChange={(v)=>updateItem(selectedItem.id,{serial:v})}/>
              <label className="studio-field"><span>{t.status}</span><select value={selectedItem.status} onChange={(e)=>updateItem(selectedItem.id,{status:e.target.value,placement:['Sold','Lost','Retired'].includes(e.target.value)?null:selectedItem.placement,archivedAt:e.target.value==='Retired'?new Date().toISOString().slice(0,10):null})}>{STATUS_OPTIONS.map((s)=><option key={s} value={s}>{statusText[locale]?.[s]||s}</option>)}</select></label>
              <label className="studio-field"><span>{t.condition}</span><select value={selectedItem.condition} onChange={(e)=>updateItem(selectedItem.id,{condition:e.target.value})}>{CONDITION_OPTIONS.map((s)=><option key={s} value={s}>{statusText[locale]?.[s]||s}</option>)}</select></label>
              <Field label={t.location} value={selectedItem.location} onChange={(v)=>updateItem(selectedItem.id,{location:v})}/>
            </div>
            <h4>{t.dimensions}</h4>
            <div className="studio-room-inputs">
              <Field label={t.widthShort+' (cm)'} type="number" min={0.1} disabled={selectedItem.dimensionsStatus==='manufacturer'} value={selectedItem.widthCm ?? ''} onChange={(v)=>updateItem(selectedItem.id,{widthCm:v,dimensionsStatus:v&&selectedItem.heightCm?'user':'unknown'})}/>
              <Field label={t.heightShort+' (cm)'} type="number" min={0.1} disabled={selectedItem.dimensionsStatus==='manufacturer'} value={selectedItem.heightCm ?? ''} onChange={(v)=>updateItem(selectedItem.id,{heightCm:v,dimensionsStatus:v&&selectedItem.widthCm?'user':'unknown'})}/>
              <Field label={t.depthShort+' (cm)'} type="number" min={0.1} disabled={selectedItem.dimensionsStatus==='manufacturer'} value={selectedItem.depthCm ?? ''} onChange={(v)=>updateItem(selectedItem.id,{depthCm:v,dimensionsStatus:v?'user':selectedItem.dimensionsStatus})}/>
            </div>
            <span className={'studio-scale-badge studio-scale-badge--'+(selectedItem.dimensionsStatus||'unknown')}>{selectedItem.dimensionsStatus==='manufacturer'?t.dimensionsManufacturer:selectedItem.dimensionsStatus==='user'?t.dimensionsUser:selectedItem.dimensionsStatus==='estimated'?t.dimensionsEstimated:t.dimensionsUnknown}</span>
            {selectedItem.dimensionsSourceUrl && <a className="studio-source-link" href={selectedItem.dimensionsSourceUrl} target="_blank" rel="noreferrer">{t.source}: {selectedItem.dimensionsSourceName || selectedItem.dimensionsSourceUrl}</a>}
            <details className="studio-details" open><summary>{t.acquisition}</summary>
              <div className="studio-form-grid">
                <Field label={t.acquiredAt} type="date" value={selectedItem.acquiredAt} onChange={(v)=>updateItem(selectedItem.id,{acquiredAt:v})}/>
                <Field label={t.purchasePrice} type="number" min={0} step="0.01" value={selectedItem.purchasePriceMinor===null||selectedItem.purchasePriceMinor===undefined?'':selectedItem.purchasePriceMinor/100} onChange={(v)=>updateItem(selectedItem.id,{purchasePriceMinor:v===null?null:Math.round(v*100)})}/>
                <label className="studio-field"><span>{t.currency}</span><select value={selectedItem.purchaseCurrency||'EUR'} onChange={(e)=>updateItem(selectedItem.id,{purchaseCurrency:e.target.value})}>{currencies.map((c)=><option key={c}>{c}</option>)}</select></label>
                <Field label={t.supplier} value={selectedItem.supplier} onChange={(v)=>updateItem(selectedItem.id,{supplier:v})}/>
                <Field label={t.invoice} value={selectedItem.invoiceReference} onChange={(v)=>updateItem(selectedItem.id,{invoiceReference:v})}/>
                <Field label={t.warranty} type="date" value={selectedItem.warrantyExpiresAt} onChange={(v)=>updateItem(selectedItem.id,{warrantyExpiresAt:v})}/>
              </div>
            </details>
            <div className="studio-selection-actions">
              {selectedItem.placement ? <button type="button" className="studio-button studio-button--secondary" onClick={()=>removeItemFromScene(selectedItem)}>{t.removeScene}</button> : statusesActive.has(selectedItem.status) && <button type="button" className="studio-button studio-button--secondary" onClick={()=>placeItem(selectedItem)}>{t.place}</button>}
              {selectedItem.status!=='Retired' && <button type="button" className="studio-button studio-button--danger" onClick={()=>retireItem(selectedItem)}>{t.retire}</button>}
            </div>
            <div className="studio-movement-history"><h4>{t.history}</h4>
              {movementsForItem(selectedItem.id).length===0?<p className="studio-empty-note">{t.noHistory}</p>:movementsForItem(selectedItem.id).map((movement)=><div key={movement.id} className="studio-movement-row"><strong>{movement.type.replaceAll('_',' ')}</strong><small>{fmtDate(movement.occurredAt,locale==='fr'?'fr-FR':locale)}</small><small>{movement.fromStatus||'—'} → {movement.toStatus||'—'} · {movement.fromLocation||'—'} → {movement.toLocation||'—'}</small></div>)}
            </div>
          </div>}
          {selectedFurniture && <div className="studio-selection-content">
            <FurnitureArt missingPhoto={t.missingPhoto} furniture={selectedFurniture}/>
            <h3>{selectedFurniture.name}</h3>
            {selectedAsset?.imageSourceUrl && <a className="studio-source-link" href={selectedAsset.imageSourceUrl} target="_blank" rel="noreferrer">{t.source}: {selectedAsset.imageSourceName}</a>}
            {selectedAsset?.rightsStatus==='review_required' && <p className="studio-help-note">{t.sourceReview}</p>}
            <div className="studio-form-grid">
              <Field label={t.furnitureName} value={selectedFurniture.name} onChange={(v)=>updateFurniture(selectedFurniture.id,{name:v})}/>
              <Field label={t.widthShort+' (cm)'} type="number" min={1} value={selectedFurniture.widthCm} onChange={(v)=>updateFurniture(selectedFurniture.id,{widthCm:v,scaleStatus:'user'})}/>
              <Field label={t.heightShort+' (cm)'} type="number" min={1} value={selectedFurniture.heightCm} onChange={(v)=>updateFurniture(selectedFurniture.id,{heightCm:v,scaleStatus:'user'})}/>
              <Field label={t.depthShort+' (cm)'} type="number" min={1} value={selectedFurniture.depthCm} onChange={(v)=>updateFurniture(selectedFurniture.id,{depthCm:v,scaleStatus:'user'})}/>
              <label className="studio-field"><span>{t.finish}</span>
                <select value={FURNITURE_FINISHES.some(({key}) => key === selectedFurniture.finishKey) ? selectedFurniture.finishKey : ''}
                  onChange={(e)=>updateFurniture(selectedFurniture.id,{finishKey:e.target.value||null})}>
                  <option value="">{locale === 'fr' ? 'Photo d’origine' : 'Original photo'}</option>
                  {FURNITURE_FINISHES.map((finish)=><option key={finish.key} value={finish.key}>{finish[locale] || finish.en}</option>)}
                </select>
              </label>
            </div>
            <button type="button" className="studio-button studio-button--danger" onClick={()=>removeFurniture(selectedFurniture.id)}>{t.delete}</button>
          </div>}
          {selectedZone && <div className="studio-selection-content">
            <h3>{selectedZone.name}</h3>
            <div className="studio-form-grid">
              <Field label={t.name} value={selectedZone.name} onChange={(v)=>updateStudio((s)=>({...s,zones:s.zones.map((z)=>z.id===selectedZone.id?{...z,name:v}:z)}))}/>
              <Field label={t.widthShort+' (cm)'} type="number" min={1} value={selectedZone.widthCm} onChange={(v)=>updateStudio((s)=>({...s,zones:s.zones.map((z)=>z.id===selectedZone.id?{...z,widthCm:v}:z)}))}/>
              <Field label={t.heightShort+' (cm)'} type="number" min={1} value={selectedZone.heightCm} onChange={(v)=>updateStudio((s)=>({...s,zones:s.zones.map((z)=>z.id===selectedZone.id?{...z,heightCm:v}:z)}))}/>
              <label className="studio-field"><span>{t.color}</span><input type="color" value={selectedZone.color} onChange={(e)=>updateStudio((s)=>({...s,zones:s.zones.map((z)=>z.id===selectedZone.id?{...z,color:e.target.value}:z)}))}/></label>
            </div>
            <button type="button" className="studio-button studio-button--danger" onClick={()=>removeZone(selectedZone.id)}>{t.delete}</button>
          </div>}
          {selectedDecor && <div className="studio-selection-content">
            <h3>{selectedDecor.name}</h3>
            <div className="studio-form-grid">
              <Field label={t.name} value={selectedDecor.name} onChange={(v)=>updateStudio((s)=>({...s,decor:s.decor.map((d)=>d.id===selectedDecor.id?{...d,name:v}:d)}))}/>
              <Field label={t.widthShort+' (cm)'} type="number" min={1} value={selectedDecor.widthCm} onChange={(v)=>updateStudio((s)=>({...s,decor:s.decor.map((d)=>d.id===selectedDecor.id?{...d,widthCm:v}:d)}))}/>
              <Field label={t.heightShort+' (cm)'} type="number" min={1} value={selectedDecor.heightCm} onChange={(v)=>updateStudio((s)=>({...s,decor:s.decor.map((d)=>d.id===selectedDecor.id?{...d,heightCm:v}:d)}))}/>
              <label className="studio-field"><span>{t.surface}</span><select value={selectedDecor.surface} onChange={(e)=>updateStudio((s)=>({...s,decor:s.decor.map((d)=>d.id===selectedDecor.id?{...d,surface:e.target.value}:d)}))}><option value="wall">Mur</option><option value="floor">Sol</option><option value="ceiling">Plafond</option></select></label>
              <label className="studio-field"><span>{t.color}</span><input type="color" value={selectedDecor.color} onChange={(e)=>updateStudio((s)=>({...s,decor:s.decor.map((d)=>d.id===selectedDecor.id?{...d,color:e.target.value}:d)}))}/></label>
            </div>
            <button type="button" className="studio-button studio-button--danger" onClick={()=>removeDecor(selectedDecor.id)}>{t.delete}</button>
          </div>}
        </div>

        <div className="studio-panel studio-compatibility-panel">
          <div className="studio-panel-heading"><h2>{t.compatibility}</h2></div>
          {!selectedItem && <p className="studio-empty-note">{t.noSelection}</p>}
          {selectedItem && <>
            <h3>{selectedItem.name}</h3>
            <h4>Connexions avec le matériel installé</h4>
            {selectedConnections.length===0?<p className="studio-empty-note">{t.compatibilityUnknown}</p>:selectedConnections.map(({item,result})=><div key={item.id} className="studio-compat-row"><strong>{item.name}</strong><span className={'studio-compat-status studio-compat-status--'+result.status}>{result.status}</span><small>{result.detail}</small></div>)}
            <h4>Produits complémentaires confirmés</h4>
            {selectedComplements.length===0?<p className="studio-empty-note">{t.noComplements}</p>:selectedComplements.map(({product,...result})=><div key={product.id} className="studio-complement-row"><ProductArt src={product.image} label={product.model} kind={product.category}/><div><strong>{product.brand} {product.model}</strong><small>{result.detail}</small></div></div>)}
          </>}
        </div>
      </section>
    </>}
  </main>;
}
