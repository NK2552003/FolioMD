const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/jszip.min-8X3dTJCn.js","assets/index-DiijPFsG.js","assets/index-BO_rjuTE.css"])))=>i.map(i=>d[i]);
import{Ht as e,J as t,K as n,O as r,S as i,Zt as a,at as o,c as s,cn as c,ct as l,dn as u,ft as d,k as f,lt as p,on as m,ot as h,tn as g,z as _}from"./index-DiijPFsG.js";import{t as v}from"./archive-Cx36KwZA.js";import{t as y}from"./printer-Do4oTBa6.js";var b=m(`file-down`,[[`path`,{d:`M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z`,key:`1rqfz7`}],[`path`,{d:`M14 2v4a2 2 0 0 0 2 2h4`,key:`tnqrlb`}],[`path`,{d:`M12 18v-6`,key:`17g6i2`}],[`path`,{d:`m9 15 3 3 3-3`,key:`1npd3o`}]]),x=u(c(),1);function S(){let e=``,t=[];return typeof document>`u`?{inlineCss:e,headLinks:``}:(document.querySelectorAll(`link[rel="stylesheet"]`).forEach(e=>{let n=e.href;n&&t.push(`<link rel="stylesheet" href="${w(n)}" />`)}),Array.from(document.styleSheets).forEach(t=>{try{let n=t.cssRules;if(!n)return;for(let t=0;t<n.length;t++)e+=n[t].cssText+`
`}catch{}}),{inlineCss:e,headLinks:t.join(`
`)})}function C(e){return e.replace(/&/g,`&amp;`).replace(/</g,`&lt;`).replace(/>/g,`&gt;`).replace(/"/g,`&quot;`)}function w(e){return e.replace(/&/g,`&amp;`).replace(/"/g,`&quot;`).replace(/'/g,`&#39;`).replace(/</g,`&lt;`).replace(/>/g,`&gt;`)}function T(e){let t=e.cloneNode(!0);return t.querySelectorAll(`[data-no-export="true"]`).forEach(e=>e.remove()),t.querySelectorAll(`button`).forEach(e=>{let t=(e.getAttribute(`aria-label`)||``).toLowerCase(),n=(e.getAttribute(`title`)||``).toLowerCase(),r=(e.textContent||``).trim().toLowerCase();(t.includes(`copy`)||t.includes(`expand`)||t.includes(`zoom`)||n.includes(`copy`)||r===`copy`||r===`copied`)&&e.remove()}),t.querySelectorAll(`input[type="checkbox"]`).forEach(e=>{let t=e;t.checked?t.setAttribute(`checked`,`checked`):t.removeAttribute(`checked`)}),t.querySelectorAll(`script, iframe, object, embed, applet, base, meta`).forEach(e=>{e.remove()}),t.querySelectorAll(`*`).forEach(e=>{for(let t of Array.from(e.attributes)){let n=t.name.toLowerCase();if(n.startsWith(`on`))e.removeAttribute(t.name);else if(n===`href`||n===`src`||n===`xlink:href`||n===`action`||n===`formaction`){let n=t.value.replace(/[\u0000-\u0020]+/g,``).toLowerCase();(n.startsWith(`javascript:`)||n.startsWith(`vbscript:`)||n.startsWith(`data:text/html`)||n.startsWith(`data:image/svg+xml`))&&e.removeAttribute(t.name)}}}),t.querySelectorAll(`svg`).forEach(e=>{e.style.maxWidth=`100%`,e.style.height=`auto`}),t.innerHTML}function E(e,t){let{inlineCss:n,headLinks:r}=S(),i=T(e),a=t.theme===`dark`,o=t.paperSize===`letter`?`letter`:`A4`,s=new Date().toLocaleDateString(void 0,{year:`numeric`,month:`short`,day:`numeric`}),c=`
    @page {
      size: ${o};
      margin: 14mm 15mm;
    }
    ${a?``:`
    :root, html, body {
      color-scheme: light !important;
      --bg-canvas: #FFFFFF !important;
      --bg-surface: #F8F9FA !important;
      --bg-elevated: #F1F5F9 !important;
      --border-subtle: #E2E8F0 !important;
      --border-strong: #CBD5E1 !important;
      --text-primary: #0F172A !important;
      --text-muted: #475569 !important;
      background-color: #FFFFFF !important;
      color: #0F172A !important;
    }
    .export-content,
    .export-content article,
    .export-content p,
    .export-content li,
    .export-content td,
    .export-content th,
    .export-content blockquote,
    .export-content h1,
    .export-content h2,
    .export-content h3,
    .export-content h4,
    .export-content h5,
    .export-content h6,
    .export-content strong,
    .export-content .katex,
    .export-content .katex * {
      color: #0F172A;
    }
    .export-content a {
      color: #1D4ED8;
    }
    .export-content pre,
    .export-content code {
      color: #0F172A;
    }
    .export-content .hljs {
      color: #0F172A !important;
    }
    `}
    html, body {
      margin: 0;
      padding: 0;
      height: auto !important;
      overflow: visible !important;
      background-color: ${a?`#0B0D10`:`#FFFFFF`} !important;
      color: ${a?`#F1F5F9`:`#0F172A`} !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    .export-shell {
      max-width: 820px;
      margin: 0 auto;
      padding: 12px 0 28px;
    }
    .export-doc-header {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 12px;
      padding-bottom: 10px;
      margin-bottom: 18px;
      border-bottom: 1px solid ${a?`#232832`:`#E2E8F0`};
      font-size: 11px;
      color: ${a?`#94A3B8`:`#64748B`};
    }
    .export-doc-header strong {
      color: ${a?`#F1F5F9`:`#0F172A`};
      font-size: 12px;
    }
    /* Prevent awkward mid-block splits across PDF pages */
    pre, blockquote, table, figure, .katex-display, .mermaid-container {
      break-inside: avoid;
      page-break-inside: avoid;
    }
    h1, h2, h3, h4 {
      break-after: avoid;
      page-break-after: avoid;
    }
    pre {
      white-space: pre-wrap !important;
      word-break: break-word !important;
      overflow-x: visible !important;
    }
    img {
      max-width: 100% !important;
      max-height: 210mm !important;
      height: auto !important;
      break-inside: avoid;
    }
    table {
      width: 100%;
      border-collapse: collapse;
    }
    /* Remove bottom mobile dock spacing inside exported document */
    article {
      padding: 0 !important;
      max-width: 100% !important;
    }
    @media print {
      body {
        background-color: ${a?`#0B0D10`:`#FFFFFF`} !important;
        color: ${a?`#F1F5F9`:`#0F172A`} !important;
      }
      .export-shell {
        max-width: 100%;
        padding: 0;
      }
    }
  `;return`<!doctype html>
<html lang="en" class="${a?`dark`:`light-scope`}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${C(t.title)} — FolioMD</title>
  ${r}
  <style>${n.replace(/<\/style/gi,`<\\/style`)}</style>
  <style>${c}</style>
</head>
<body class="${a?`dark bg-[#0B0D10] text-[#F1F5F9]`:`light-scope bg-white text-[#0F172A]`}">
  <div class="export-shell">
    ${t.includeHeader===!1?``:`<div class="export-doc-header">
            <strong>${C(t.title)}</strong>
            <span>${C(t.subtitle||`Exported from FolioMD · ${s}`)}</span>
          </div>`}
    <div class="export-content">${i}</div>
  </div>
</body>
</html>`}async function D(e,r){let i=E(e,{...r,theme:`light`}),a=n();if(t()&&a?.printHtml)await a.printHtml({html:i,title:r.title||`FolioMD Note`});else return new Promise((e,t)=>{let n=document.createElement(`iframe`);n.setAttribute(`aria-hidden`,`true`),n.style.position=`fixed`,n.style.left=`-9999px`,n.style.top=`0`,n.style.width=`210mm`,n.style.height=`297mm`,n.style.border=`0`,n.style.opacity=`0`,n.style.pointerEvents=`none`;let r=!1,a=()=>{r||(r=!0,n.parentNode&&n.parentNode.removeChild(n))};n.onload=()=>{let r=n.contentWindow;if(!r){a(),t(Error(`Print frame unavailable`));return}let i=()=>{try{let t=()=>{r.removeEventListener(`afterprint`,t),a(),e()};r.addEventListener(`afterprint`,t),r.focus(),r.print(),window.setTimeout(()=>{a(),e()},3e4)}catch(e){a(),t(e)}},o=r.document.fonts&&`ready`in r.document.fonts?r.document.fonts.ready.catch(()=>void 0):Promise.resolve(),s=Array.from(r.document.images),c=Promise.all(s.map(e=>e.complete?Promise.resolve():new Promise(t=>{let n=window.setTimeout(t,4e3);e.onload=()=>{window.clearTimeout(n),t()},e.onerror=()=>{window.clearTimeout(n),t()}})));Promise.all([o,c]).then(()=>{window.setTimeout(i,120)})},n.srcdoc=i,document.body.appendChild(n)})}async function O(e,t,n){let r=E(e,n),i=_(t).replace(/[^\w\s.-]/g,``).trim()||`note`,a=new Blob([r],{type:`text/html;charset=utf-8`}),o=await h(a,`${i}.html`);return{path:o.path,method:o.method}}async function k(e){let t=new Blob([e.content],{type:`text/markdown;charset=utf-8`}),n=e.name.endsWith(`.md`)?e.name:`${e.name}.md`,r=await h(t,n);return{path:r.path,method:r.method}}async function A(e,t,n,r){let{default:a}=await i(async()=>{let{default:e}=await import(`./jszip.min-8X3dTJCn.js`).then(e=>u(e.default,1));return{default:e}},__vite__mapDeps([0,1,2])),s=new a,c=_(e.name).replace(/[^\w\s.-]/g,``).trim()||`note`,l=o(e.name,`${c}.md`);if(s.file(l,e.content),t){let e=E(t,r);s.file(o(`${c}-rendered.html`,`note-rendered.html`),e)}let d=/foliomd-media:\/\/([a-zA-Z0-9_-]+)/g,f=new Set,p;for(;(p=d.exec(e.content))!==null;)f.add(p[1]);if(f.size>0){let e=s.folder(`attachments`),t=new Set;f.forEach(r=>{if(!Object.prototype.hasOwnProperty.call(n,r))return;let i=n[r];if(!i||!e)return;let a=i.dataUrl.split(`,`)[1];if(a){let n=o(i.name||`${r}.bin`,`${r}.bin`).split(`/`).pop()||`${r}.bin`;t.has(n)&&(n=`${r}-${n}`),t.add(n),e.file(n,a,{base64:!0})}})}let m=await s.generateAsync({type:`blob`}),g=await h(m,`${c}-bundle.zip`);return{path:g.path,method:g.method}}var j=f(),M=`/app/applet/src/components/editor/ExportNoteModal.tsx`,N=({open:t,file:n,allFiles:i,mediaAssets:o,analytics:c,readerPrefs:u,onClose:f,onShowToast:m})=>{let h=(0,x.useRef)(null),[S,C]=(0,x.useState)(`A4`),[w,T]=(0,x.useState)(`light`),[E,N]=(0,x.useState)(!0),[P,F]=(0,x.useState)(null),[I,L]=(0,x.useState)(null);(0,x.useEffect)(()=>{if(!t)return;let e=e=>{e.key===`Escape`&&f()};return window.addEventListener(`keydown`,e),()=>window.removeEventListener(`keydown`,e)},[t,f]);let R=typeof c.frontmatter.title==`string`&&c.frontmatter.title.trim()||_(n.name),z=[typeof c.frontmatter.course==`string`?c.frontmatter.course:null,`${c.wordCount} words`,c.mathCount>0?`${c.mathCount} math`:null,c.diagramCount>0?`${c.diagramCount} diagrams`:null].filter(Boolean).join(` · `),B=(e,t)=>{L(e),m(t),window.setTimeout(()=>L(t=>t===e?null:t),2e3)},V=async()=>{F(`pdf`);try{w!==`light`&&(T(`light`),await new Promise(e=>window.setTimeout(e,260)));let e=h.current;if(!e)return;await D(e,{title:R,subtitle:z,paperSize:S,theme:`light`,includeHeader:E}),B(`pdf`,`Light Mode Vector PDF ready — select "Save as PDF"`)}catch{m(`Unable to open print frame — try Download HTML instead`)}finally{F(null)}},H=async()=>{let e=h.current;if(e){F(`html`);try{let t=await O(e,n.name,{title:R,subtitle:z,paperSize:S,theme:w,includeHeader:E});B(`html`,t.method===`native`&&t.path?`Saved to ${t.path}`:`Exported ${_(n.name)}.html`)}catch{m(`Failed to export offline HTML`)}finally{F(null)}}},U=async()=>{F(`md`);try{let e=await k(n);B(`md`,e.method===`native`&&e.path?`Saved to ${e.path}`:`Exported ${n.name}`)}catch{m(`Failed to export ${n.name}`)}finally{F(null)}},W=async()=>{F(`zip`);try{let e=await A(n,h.current,o,{title:R,subtitle:z,paperSize:S,theme:w,includeHeader:E});B(`zip`,e.method===`native`&&e.path?`Saved bundle to ${e.path}`:`Exported ${_(n.name)}-bundle.zip`)}catch{m(`Failed to export note bundle ZIP`)}finally{F(null)}};return(0,j.jsxDEV)(p,{children:t&&(0,j.jsxDEV)(l.div,{initial:{opacity:0},animate:{opacity:1},exit:{opacity:0},transition:{duration:.16},className:`fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center safe-inset-modal`,onClick:f,children:(0,j.jsxDEV)(l.div,{initial:{opacity:0,y:14,scale:.97},animate:{opacity:1,y:0,scale:1},exit:{opacity:0,y:10,scale:.97},transition:{type:`spring`,stiffness:420,damping:32},onClick:e=>e.stopPropagation(),className:`w-full max-w-5xl max-h-[calc(100dvh-2rem-var(--sat)-var(--sab))] rounded-3xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#13161B] shadow-2xl flex flex-col overflow-hidden`,children:[(0,j.jsxDEV)(`div`,{className:`flex items-center justify-between gap-3 px-4 sm:px-5 h-13 border-b border-[#E2E8F0] dark:border-[#232832] shrink-0`,children:[(0,j.jsxDEV)(`div`,{className:`flex items-center gap-2.5 min-w-0`,children:[(0,j.jsxDEV)(y,{className:`w-4 h-4 text-[#1D4ED8] dark:text-[#3B82F6] shrink-0`},void 0,!1,{fileName:M,lineNumber:191,columnNumber:17},void 0),(0,j.jsxDEV)(`div`,{className:`min-w-0`,children:[(0,j.jsxDEV)(`h2`,{className:`text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9] truncate`,children:`Export Note & Vector PDF`},void 0,!1,{fileName:M,lineNumber:193,columnNumber:19},void 0),(0,j.jsxDEV)(`p`,{className:`text-[11px] text-[#64748B] truncate`,children:[n.name,` · Renders KaTeX math, Mermaid SVGs, plots, syntax code, tables & images`]},void 0,!0,{fileName:M,lineNumber:196,columnNumber:19},void 0)]},void 0,!0,{fileName:M,lineNumber:192,columnNumber:17},void 0)]},void 0,!0,{fileName:M,lineNumber:190,columnNumber:15},void 0),(0,j.jsxDEV)(`button`,{type:`button`,onClick:f,className:`w-8 h-8 rounded-full inline-flex items-center justify-center text-[#64748B] hover:bg-[#F1F5F9] dark:hover:bg-[#1A1F27]`,"aria-label":`Close export modal`,children:(0,j.jsxDEV)(d,{className:`w-4 h-4`},void 0,!1,{fileName:M,lineNumber:207,columnNumber:17},void 0)},void 0,!1,{fileName:M,lineNumber:201,columnNumber:15},void 0)]},void 0,!0,{fileName:M,lineNumber:189,columnNumber:13},void 0),(0,j.jsxDEV)(`div`,{className:`flex-1 min-h-0 flex flex-col lg:flex-row overflow-y-auto lg:overflow-hidden`,children:[(0,j.jsxDEV)(`div`,{className:`w-full lg:w-80 border-b lg:border-b-0 lg:border-r border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#0B0D10] p-4 space-y-4 lg:overflow-y-auto shrink-0`,children:[(0,j.jsxDEV)(`div`,{className:`space-y-1.5`,children:[(0,j.jsxDEV)(`div`,{className:`text-[11px] font-semibold uppercase tracking-wide text-[#64748B]`,children:`Page Size`},void 0,!1,{fileName:M,lineNumber:217,columnNumber:19},void 0),(0,j.jsxDEV)(`div`,{className:`w-full grid grid-cols-2 p-1 rounded-xl bg-white dark:bg-[#13161B] border border-[#E2E8F0] dark:border-[#232832] gap-1`,children:[`A4`,`letter`].map(e=>(0,j.jsxDEV)(`button`,{type:`button`,onClick:()=>C(e),className:`h-9 rounded-lg text-xs font-semibold transition-colors ${S===e?`bg-[#1D4ED8] dark:bg-[#3B82F6] text-white`:`text-[#475569] dark:text-[#94A3B8]`}`,children:e===`A4`?`A4 (ISO)`:`US Letter`},e,!1,{fileName:M,lineNumber:222,columnNumber:23},void 0))},void 0,!1,{fileName:M,lineNumber:220,columnNumber:19},void 0)]},void 0,!0,{fileName:M,lineNumber:216,columnNumber:17},void 0),(0,j.jsxDEV)(`div`,{className:`space-y-1.5`,children:[(0,j.jsxDEV)(`div`,{className:`text-[11px] font-semibold uppercase tracking-wide text-[#64748B]`,children:`Preview & HTML Theme (PDF Always Light)`},void 0,!1,{fileName:M,lineNumber:240,columnNumber:19},void 0),(0,j.jsxDEV)(`div`,{className:`w-full grid grid-cols-2 p-1 rounded-xl bg-white dark:bg-[#13161B] border border-[#E2E8F0] dark:border-[#232832] gap-1`,children:[(0,j.jsxDEV)(`button`,{type:`button`,onClick:()=>T(`light`),className:`h-9 rounded-lg text-xs font-semibold transition-colors ${w===`light`?`bg-[#1D4ED8] dark:bg-[#3B82F6] text-white`:`text-[#475569] dark:text-[#94A3B8]`}`,children:`Light Paper`},void 0,!1,{fileName:M,lineNumber:244,columnNumber:21},void 0),(0,j.jsxDEV)(`button`,{type:`button`,onClick:()=>T(`dark`),className:`h-9 rounded-lg text-xs font-semibold transition-colors ${w===`dark`?`bg-[#1D4ED8] dark:bg-[#3B82F6] text-white`:`text-[#475569] dark:text-[#94A3B8]`}`,children:`Dark HTML`},void 0,!1,{fileName:M,lineNumber:255,columnNumber:21},void 0)]},void 0,!0,{fileName:M,lineNumber:243,columnNumber:19},void 0)]},void 0,!0,{fileName:M,lineNumber:239,columnNumber:17},void 0),(0,j.jsxDEV)(`div`,{className:`px-3 py-1 rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#13161B]`,children:(0,j.jsxDEV)(r,{label:`Title & Metadata Header`,checked:E,onChange:N,size:`sm`,compact:!0},void 0,!1,{fileName:M,lineNumber:270,columnNumber:19},void 0)},void 0,!1,{fileName:M,lineNumber:269,columnNumber:17},void 0),(0,j.jsxDEV)(`div`,{className:`space-y-2.5 pt-2 border-t border-[#E2E8F0] dark:border-[#232832]`,children:[(0,j.jsxDEV)(`button`,{type:`button`,disabled:P!==null,onClick:()=>void V(),className:`w-full h-11 px-4 rounded-xl bg-[#1D4ED8] dark:bg-[#3B82F6] hover:bg-[#1E40AF] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50`,children:[I===`pdf`?(0,j.jsxDEV)(g,{className:`w-4 h-4 shrink-0`},void 0,!1,{fileName:M,lineNumber:288,columnNumber:23},void 0):(0,j.jsxDEV)(y,{className:`w-4 h-4 shrink-0`},void 0,!1,{fileName:M,lineNumber:290,columnNumber:23},void 0),(0,j.jsxDEV)(`span`,{className:`truncate`,children:P===`pdf`?`Preparing Vector PDF...`:`Export Vector PDF (Print / Save)`},void 0,!1,{fileName:M,lineNumber:292,columnNumber:21},void 0)]},void 0,!0,{fileName:M,lineNumber:281,columnNumber:19},void 0),(0,j.jsxDEV)(`div`,{className:`grid grid-cols-2 gap-2.5 w-full`,children:[(0,j.jsxDEV)(`button`,{type:`button`,disabled:P!==null,onClick:()=>void H(),className:`w-full h-11 px-3 rounded-xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#13161B] hover:border-[#1D4ED8] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors min-w-0`,children:[I===`html`?(0,j.jsxDEV)(g,{className:`w-3.5 h-3.5 text-[#15803D] shrink-0`},void 0,!1,{fileName:M,lineNumber:307,columnNumber:25},void 0):(0,j.jsxDEV)(a,{className:`w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#3B82F6] shrink-0`},void 0,!1,{fileName:M,lineNumber:309,columnNumber:25},void 0),(0,j.jsxDEV)(`span`,{className:`truncate`,children:`Offline HTML`},void 0,!1,{fileName:M,lineNumber:311,columnNumber:23},void 0)]},void 0,!0,{fileName:M,lineNumber:300,columnNumber:21},void 0),(0,j.jsxDEV)(`button`,{type:`button`,disabled:P!==null,onClick:()=>void U(),className:`w-full h-11 px-3 rounded-xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#13161B] hover:border-[#1D4ED8] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors min-w-0`,children:[I===`md`?(0,j.jsxDEV)(g,{className:`w-3.5 h-3.5 text-[#15803D] shrink-0`},void 0,!1,{fileName:M,lineNumber:321,columnNumber:25},void 0):(0,j.jsxDEV)(e,{className:`w-3.5 h-3.5 text-[#475569] dark:text-[#94A3B8] shrink-0`},void 0,!1,{fileName:M,lineNumber:323,columnNumber:25},void 0),(0,j.jsxDEV)(`span`,{className:`truncate`,children:`Raw .md`},void 0,!1,{fileName:M,lineNumber:325,columnNumber:23},void 0)]},void 0,!0,{fileName:M,lineNumber:314,columnNumber:21},void 0)]},void 0,!0,{fileName:M,lineNumber:299,columnNumber:19},void 0),(0,j.jsxDEV)(`button`,{type:`button`,disabled:P!==null,onClick:()=>void W(),className:`w-full h-11 px-3 rounded-xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#13161B] hover:border-[#1D4ED8] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors`,children:[I===`zip`?(0,j.jsxDEV)(g,{className:`w-3.5 h-3.5 text-[#15803D] shrink-0`},void 0,!1,{fileName:M,lineNumber:336,columnNumber:23},void 0):(0,j.jsxDEV)(v,{className:`w-3.5 h-3.5 text-[#475569] dark:text-[#94A3B8] shrink-0`},void 0,!1,{fileName:M,lineNumber:338,columnNumber:23},void 0),(0,j.jsxDEV)(`span`,{className:`truncate`,children:`Note + HTML + Images Bundle (.zip)`},void 0,!1,{fileName:M,lineNumber:340,columnNumber:21},void 0)]},void 0,!0,{fileName:M,lineNumber:329,columnNumber:19},void 0)]},void 0,!0,{fileName:M,lineNumber:280,columnNumber:17},void 0),(0,j.jsxDEV)(`div`,{className:`p-3.5 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#13161B] text-[11px] text-[#475569] dark:text-[#94A3B8] leading-relaxed`,children:[(0,j.jsxDEV)(`div`,{className:`font-semibold text-[#0F172A] dark:text-[#F1F5F9] flex items-center gap-1.5 mb-1`,children:[(0,j.jsxDEV)(b,{className:`w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#3B82F6]`},void 0,!1,{fileName:M,lineNumber:346,columnNumber:21},void 0),(0,j.jsxDEV)(`span`,{children:`Android & Desktop PDF Tip`},void 0,!1,{fileName:M,lineNumber:347,columnNumber:21},void 0)]},void 0,!0,{fileName:M,lineNumber:345,columnNumber:19},void 0),`Tap `,(0,j.jsxDEV)(`strong`,{children:`Export Vector PDF`},void 0,!1,{fileName:M,lineNumber:349,columnNumber:23},void 0),` and select `,(0,j.jsxDEV)(`strong`,{children:`Save as PDF`},void 0,!1,{fileName:M,lineNumber:349,columnNumber:69},void 0),` in the system print sheet for crisp selectable text, vector math equations, Mermaid diagrams, and high-res images across pages.`]},void 0,!0,{fileName:M,lineNumber:344,columnNumber:17},void 0)]},void 0,!0,{fileName:M,lineNumber:214,columnNumber:15},void 0),(0,j.jsxDEV)(`div`,{className:`flex-1 min-h-0 overflow-y-auto bg-[#E2E8F0]/60 dark:bg-[#080A0D] p-4 sm:p-6`,children:(0,j.jsxDEV)(`div`,{className:`mx-auto rounded-2xl border shadow-sm overflow-hidden transition-colors ${S===`A4`?`max-w-[794px]`:`max-w-[816px]`} ${w===`dark`?`dark bg-[#0B0D10] text-[#F1F5F9] border-[#232832]`:`light-scope bg-white text-[#0F172A] border-[#CBD5E1]`}`,children:[E&&(0,j.jsxDEV)(`div`,{className:`px-6 sm:px-8 pt-6 pb-3 border-b flex flex-wrap items-baseline justify-between gap-2 text-xs ${w===`dark`?`border-[#232832] text-[#F1F5F9]`:`border-[#E2E8F0] text-[#0F172A]`}`,children:[(0,j.jsxDEV)(`span`,{className:`font-bold`,children:R},void 0,!1,{fileName:M,lineNumber:374,columnNumber:23},void 0),(0,j.jsxDEV)(`span`,{className:`text-[#64748B] font-mono text-[11px]`,children:z||`FolioMD Document`},void 0,!1,{fileName:M,lineNumber:375,columnNumber:23},void 0)]},void 0,!0,{fileName:M,lineNumber:367,columnNumber:21},void 0),(0,j.jsxDEV)(`div`,{ref:h,className:`px-2 sm:px-4 py-2`,children:(0,j.jsxDEV)(s,{file:n,allFiles:i,mediaAssets:o,analytics:c,theme:w,readerPrefs:{...u,maxWidth:`wide`},embedded:!0,onWikilinkClick:()=>{},onTagClick:()=>{},onToggleTask:()=>{}},void 0,!1,{fileName:M,lineNumber:382,columnNumber:21},void 0)},void 0,!1,{fileName:M,lineNumber:381,columnNumber:19},void 0)]},void 0,!0,{fileName:M,lineNumber:357,columnNumber:17},void 0)},void 0,!1,{fileName:M,lineNumber:356,columnNumber:15},void 0)]},void 0,!0,{fileName:M,lineNumber:212,columnNumber:13},void 0)]},void 0,!0,{fileName:M,lineNumber:180,columnNumber:11},void 0)},void 0,!1,{fileName:M,lineNumber:172,columnNumber:9},void 0)},void 0,!1,{fileName:M,lineNumber:170,columnNumber:5},void 0)};export{N as ExportNoteModal};