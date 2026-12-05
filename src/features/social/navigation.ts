import {LayoutDashboard,CalendarDays,Send,ChartNoAxesCombined,Inbox,Handshake,Users,Image,Sparkles,FileText,ClipboardList,Flag,Layers,Palette,Workflow,Settings} from 'lucide-react';
export const navigation=[
 {name:'Dashboard',path:'/',icon:LayoutDashboard,group:'main'},
 {name:'Content Planner',path:'/planner',icon:CalendarDays,group:'main'},
 {name:'Publish / Schedule',path:'/publish',icon:Send,group:'main'},
 {name:'Analytics',path:'/analytics',icon:ChartNoAxesCombined,group:'main'},
 {name:'Inbox & Comments',path:'/inbox',icon:Inbox,group:'main'},
 {name:'Engagement',path:'/engagement',icon:Handshake,group:'main'},
 {name:'Accounts',path:'/accounts',icon:Users,group:'main'},
 {name:'Assets & Media',path:'/assets',icon:Image,group:'main'},
 {name:'AI Assistant',path:'/ai',icon:Sparkles,group:'main'},
 {name:'Blog Manager',path:'/blog',icon:FileText,group:'main'},
 {name:'Reports',path:'/reports',icon:ClipboardList,group:'main'},
 {name:'Campaigns',path:'/campaigns',icon:Flag,group:'workspace'},
 {name:'Templates',path:'/templates',icon:Layers,group:'workspace'},
 {name:'Brand Kit',path:'/brand',icon:Palette,group:'workspace'},
 {name:'Automation',path:'/automation',icon:Workflow,group:'workspace'},
 {name:'Settings',path:'/settings',icon:Settings,group:'workspace'},
] as const;
export type Page = typeof navigation[number]['name'];
export function pageHead(name:string){const description=`${name} in XELIME Social Manager. Plan, organize, and review your creative content in one unified workspace.`;return {meta:[{title:`${name} · XELIME Social Manager`},{name:'description',content:description},{property:'og:title',content:`${name} · XELIME`},{property:'og:description',content:description},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]};}
