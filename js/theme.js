const systemTheme=window.matchMedia?.('(prefers-color-scheme: dark)')
let mode='auto'
try{const saved=localStorage.getItem('markdown-reader-theme');if(['auto','light','dark'].includes(saved))mode=saved}catch{}
function applyTheme(){
 document.documentElement.dataset.theme=(mode==='dark'||(mode==='auto'&&systemTheme?.matches))?'dark':'light'
}
applyTheme()
systemTheme?.addEventListener?.('change',applyTheme)
