/**
 * Hard-load brand splash (`#app-boot`).
 *
 * Phone home-screen (standalone): show immediately through `window.load`.
 *
 * Desktop/tablet hard loads: wait briefly for site chrome. If `.app-shell` (or
 * the home loading main) arrives in that window, never flash the splash — that
 * matches warm EDGE, where HTML is already complete. Only paint DRBL if the
 * tab would otherwise sit blank.
 *
 * Visibility and colors are CSS-only (`html.booting`, `#app-boot.is-hiding`).
 * Boot scripts must not rewrite `#app-boot` inline styles before React
 * hydrates (style-attribute mismatches).
 */

const DETECT = `var standalone=false,phone=false,navType="navigate";
try{
  standalone=window.matchMedia("(display-mode: standalone)").matches||window.navigator.standalone===true;
  phone=Math.min(window.screen.width,window.screen.height)<=767;
  var nav=performance.getEntriesByType("navigation")[0];
  if(nav&&nav.type) navType=nav.type;
}catch(e){}
var pwa=standalone&&phone;
var hard=navType==="navigate"||navType==="reload";`;

const SHELL_READY = `function shellReady(){
  return !!document.querySelector(".app-shell, main[aria-busy], main[data-home-stack]");
}`;

/** Runs in <head> after theme boot — before #app-boot exists. */
export const APP_BOOT_HEAD_SCRIPT = `(function(){
  ${DETECT}
  /* Desktop: do not flip booting in <head>. Body script decides after a short
     wait so fast streams never paint a full-screen splash over real chrome. */
  if(!pwa){
    document.documentElement.classList.remove("booting");
    document.documentElement.removeAttribute("data-standalone");
    return;
  }
  document.documentElement.setAttribute("data-standalone","");
  document.documentElement.classList.add("booting");
  var dark=document.documentElement.classList.contains("dark");
  var bg=dark?"#0c0d11":"#f2f2f7";
  document.documentElement.style.backgroundColor=bg;
  try{document.documentElement.style.setProperty("color-scheme",dark?"dark":"light");}catch(e){}
})();`;

/** Critical CSS so the splash paints even if globals.css is still in flight. */
export const APP_BOOT_CRITICAL_CSS = `html.booting{background:#f2f2f7}
html.booting.dark{background:#0c0d11}
html.booting,html.booting body{min-height:100%}
#app-boot{display:none;position:fixed;inset:0;z-index:80;align-items:center;justify-content:center;flex-direction:column;gap:18px;background:#f2f2f7;transition:opacity .4s ease;pointer-events:none}
#app-boot [data-boot-word]{margin:0;font-size:28px;font-weight:700;letter-spacing:-0.04em;line-height:1;color:#1d1d1f;font-family:var(--font-sans),system-ui,sans-serif}
html.booting #app-boot{display:flex;pointer-events:auto;background:#f2f2f7}
html.booting.dark #app-boot{background:#0c0d11}
html.booting.dark #app-boot [data-boot-word]{color:#f4f4f5}
#app-boot.is-hiding{opacity:0;pointer-events:none}`;

/** Runs right after #app-boot in <body>. */
export const APP_BOOT_SCRIPT = `(function(){
  ${DETECT}
  ${SHELL_READY}
  var boot=document.getElementById("app-boot");
  var hidden=false;
  function hide(){
    if(hidden) return;
    hidden=true;
    if(boot) boot.classList.add("is-hiding");
    window.setTimeout(function(){
      document.documentElement.classList.remove("booting");
      if(boot) boot.classList.remove("is-hiding");
    },420);
  }
  function show(){
    document.documentElement.classList.add("booting");
    var dark=document.documentElement.classList.contains("dark");
    var bg=dark?"#0c0d11":"#f2f2f7";
    document.documentElement.style.backgroundColor=bg;
  }
  if(pwa){
    document.documentElement.setAttribute("data-standalone","");
    show();
    if(document.readyState==="complete") hide();
    else window.addEventListener("load",hide,{once:true});
    return;
  }
  if(!hard){
    document.documentElement.classList.remove("booting");
    return;
  }
  /* Desktop hard load: only splash if chrome is still missing after 280ms. */
  if(shellReady()) return;
  var shown=false;
  var obs=new MutationObserver(function(){
    if(shellReady()){
      obs.disconnect();
      if(shown) hide();
    }
  });
  obs.observe(document.documentElement,{childList:true,subtree:true});
  window.setTimeout(function(){
    if(shellReady()){ obs.disconnect(); return; }
    shown=true;
    show();
  },280);
  window.setTimeout(function(){ obs.disconnect(); if(shown) hide(); },8000);
})();`;
