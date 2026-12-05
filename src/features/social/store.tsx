import {createContext,useContext,useEffect,useState,type ReactNode} from 'react';
import {toast} from 'sonner';
import {type Post,type Obj,type Row,object,rows,normalizePosts,seedPosts,scrubSecrets,storageKeys,download,platforms,text} from './model';
interface State { posts:Post[]; workspace:Obj; api:Obj; config:Obj; logs:Row[]; accounts:Obj; }
const initial:State={posts:seedPosts,workspace:{},api:{providers:{},general:{}},config:{interval:5,plain:.015,url:.2,budget:5},logs:[],accounts:{accounts:platforms.slice(0,5).map((p,i)=>({id:`demo-account-${i}`,platform:p,handle:'xelime',displayName:p==='Facebook'?'XELIME Studio':'XELIME',health:'unverified',postingEnabled:true,archivedAt:null})),logs:[],settings:{}}};
interface Context {state:State;ready:boolean;saved:boolean;update:(fn:(s:State)=>State)=>void;getRows:(key:string)=>Row[];setRows:(key:string,r:Row[])=>void;backup:()=>void;restore:(value:unknown)=>void;}
const Store=createContext<Context|null>(null);
export function WorkspaceProvider({children}:{children:ReactNode}) {
 const [state,setState]=useState<State>(initial),[ready,setReady]=useState(false),[saved,setSaved]=useState(true);
 useEffect(()=>{try{const read=(key:string)=>{const raw=localStorage.getItem(key);return raw?JSON.parse(raw):null;};const legacy=read(storageKeys[0]);const workspace=object(read(storageKeys[1]));const linked=object(workspace['linked7']);workspace['linked7']={assets:[],metrics:[],followers:[],relationships:[],...linked};setState({posts:legacy?normalizePosts(legacy):seedPosts,workspace,api:object(read(storageKeys[2])||initial.api),config:object(read(storageKeys[3])||initial.config),logs:rows(read(storageKeys[4])),accounts:object(read(storageKeys[5])||initial.accounts)});}catch(e){toast.error('Existing data could not be loaded. It has not been overwritten.');setSaved(false);return;}setReady(true);},[]);
 useEffect(()=>{if(!ready)return;try{const values=[state.posts,state.workspace,state.api,state.config,state.logs,state.accounts]; storageKeys.forEach((key,i)=>localStorage.setItem(key,JSON.stringify(scrubSecrets(values[i]))));localStorage.setItem('xelime-schema-version','9');setSaved(true);}catch{setSaved(false);toast.error('Local storage is full. Export a backup before continuing.');}},[state,ready]);
 const update=(fn:(s:State)=>State)=>{setSaved(false);setState(fn);};
 const getRows=(key:string)=>rows(object(state.workspace['linked7'])[key]);
 const setRows=(key:string,r:Row[])=>update(s=>({...s,workspace:{...s.workspace,linked7:{...object(s.workspace['linked7']),[key]:r}}}));
 const backup=()=>{const values=[state.posts,state.workspace,state.api,state.config,state.logs,state.accounts];download('xelime-workspace-backup.json',JSON.stringify({schema:'xelime-full-v7',createdAt:new Date().toISOString(),records:Object.fromEntries(storageKeys.map((k,i)=>[k,scrubSecrets(values[i])]))},null,2));};
 const restore=(value:unknown)=>{const b=object(value),r=object(b['records']);if(b['schema']!=='xelime-full-v7')throw new Error('Invalid backup schema');const p=normalizePosts(r[storageKeys[0]]),ws=object(r[storageKeys[1]]),linked=object(ws['linked7']);for(const k of ['assets','metrics','followers','relationships'])if(!Array.isArray(linked[k]))throw new Error('Missing linked records');update(()=>({posts:p,workspace:ws,api:object(scrubSecrets(r[storageKeys[2]])),config:object(r[storageKeys[3]]),logs:rows(r[storageKeys[4]]),accounts:object(scrubSecrets(r[storageKeys[5]]))}));toast.success('Workspace restored.');};
 return <Store.Provider value={{state,ready,saved,update,getRows,setRows,backup,restore}}>{children}</Store.Provider>;
}
export function useWorkspace(){const c=useContext(Store);if(!c)throw new Error('WorkspaceProvider required');return c;}
export function accountLabel(row:Row){return text(row['displayName'])||text(row['handle'])||text(row['platform']);}
