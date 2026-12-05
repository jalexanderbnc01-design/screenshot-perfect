export const platforms = ['Instagram','TikTok','YouTube','X','Facebook','Bluesky','Mastodon','LinkedIn','Reddit'] as const;
export type Platform = typeof platforms[number];
export type Status = 'Drafts'|'Scheduled'|'Published'|'Failed'|'Ideas';
export interface Post { [key: string]: unknown; id: string; title: string; caption: string; platform: string; status: Status; date: string|null; tags: string[]; assetIds: string[]; accountId: string|null; }
export type Row = Record<string, unknown> & {id: string};
export type Obj = Record<string, unknown>;
export const object = (x: unknown): Obj => x && typeof x === 'object' && !Array.isArray(x) ? x as Obj : {};
export const rows = (x: unknown): Row[] => Array.isArray(x) ? x.filter(v=>v&&typeof v==='object').map((v,i)=>({...object(v),id:String(object(v)['id']||`legacy-${i}`)})) : [];
export const text = (x: unknown) => x == null ? '' : Array.isArray(x) ? x.join(', ') : String(x);
export const strings = (x: unknown): string[] => Array.isArray(x) ? x.map(String) : [];
export const uid = () => crypto.randomUUID();
export function normalizePosts(data: unknown): Post[] {
 if(!Array.isArray(data)) throw new Error('Expected a post array');
 return data.map((value,i)=>{const p=object(value); const statuses:Record<string,Status>={draft:'Drafts',scheduled:'Scheduled',posted:'Published',failed:'Failed',Drafts:'Drafts',Scheduled:'Scheduled',Published:'Published',Failed:'Failed',Ideas:'Ideas'}; const status=statuses[text(p['status'])]; if(!status||!platforms.some(x=>x===p['platform'])||typeof(p['caption']??p['text']??'')!=='string')throw new Error('Invalid post record'); const date=text(p['date']??p['scheduledFor'])||null; if(date&&Number.isNaN(Date.parse(date)))throw new Error('Invalid post date'); if(status==='Scheduled'&&!date)throw new Error('Scheduled posts need a date'); return {...p,id:text(p['id'])||`migrated-${i}`,title:text(p['title'])||text(p['text']).slice(0,90),caption:text(p['caption']??p['text']),platform:text(p['platform']),status,date,tags:strings(p['tags']),assetIds:strings(p['assetIds']),accountId:text(p['accountId'])||null}; });
}
export function validatePost(p: Pick<Post,'caption'|'platform'|'date'|'status'>, now=new Date()): string|null {
 if(!p.caption.trim())return 'Write a caption first.';
 if(p.platform==='X'&&Array.from(p.caption).length>280)return 'X captions must be 280 characters or fewer (approximate count).';
 if(p.status==='Scheduled'&&(!p.date||new Date(p.date)<=now))return 'Choose a future publishing date.';
 return null;
}
export function scrubSecrets(value:unknown):unknown { if(Array.isArray(value))return value.map(scrubSecrets); if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).filter(([k])=>!/^(accessToken|refreshToken|clientSecret|password|appPassword|apiKey|secret|token|authorization)$/i.test(k)).map(([k,v])=>[k,scrubSecrets(v)]));return value; }
export const seedPosts:Post[] = [
 ['XELIME — Concept Development','2026-12-07T14:00','Instagram','Design'],
 ['Ultratech Backpack — Design Breakdown','2026-12-08T11:00','YouTube','Education'],
 ['B62 Exosuit — System Overview','2026-12-09T16:00','TikTok','Behind the scenes'],
 ['St. Croix House — Progress Update','2026-12-10T13:00','X','Projects'],
].map((r,i)=>({id:`demo-post-${i}`,title:r[0]||'',caption:'From concept to creation. A closer look at the details behind our latest XELIME design. #Design #XELIME',date:r[1]||null,platform:r[2]||'Instagram',status:'Scheduled',tags:[r[3]||'Design'],assetIds:[],accountId:null,demo:true}));
export const storageKeys = ['xelime-social-posts','xelime-workspace-v3','xelime-api-v4','xelime-run-config','xelime-run-log','xelime-accounts-v6'] as const;
export function latestMetrics(data:Row[], from='', to='') {const latest=new Map<string,Row>(); data.filter(r=>(!from||text(r['measured']).slice(0,10)>=from)&&(!to||text(r['measured']).slice(0,10)<=to)).sort((a,b)=>text(a['measured']).localeCompare(text(b['measured']))).forEach(r=>latest.set(text(r['postId']),r));const result=[...latest.values()];const sum=(key:string)=>result.reduce((n,r)=>n+Number(r[key]||0),0); return {data:result,impressions:sum('impressions'),interactions:sum('interactions'),clicks:sum('clicks'),rate:sum('impressions')?sum('interactions')/sum('impressions')*100:0};}
export function download(name:string,content:string,type='application/json') {const url=URL.createObjectURL(new Blob([content],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
export function csv(data:unknown[][]){return data.map(r=>r.map(v=>{let s=text(v);if(/^\s*[=+\-@]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';}).join(',')).join('\r\n');}
