/*
 * Launch screen: decided before the first paint, so it never flashes when it isn't needed.
 * Shown only when the installed app starts (standalone display), once per session: a cold
 * launch shows it; switching back to the app, reloading and navigating don't.
 * LaunchGate (a client component) lifts it once the app is ready. If that hasn't happened
 * after 10 s, or a script failed to load, the screen offers "Try again" (a reload).
 */
export const LAUNCH_SCRIPT = `try{var d=document.documentElement,s=matchMedia("(display-mode: standalone)").matches||navigator.standalone===true;if(s&&!sessionStorage.getItem("launched")){sessionStorage.setItem("launched","1");d.setAttribute("data-launching","");var stuck=function(){if(d.hasAttribute("data-launching"))d.setAttribute("data-launch-stuck","")};setTimeout(stuck,10000);addEventListener("error",function(e){if(e.target&&e.target.tagName==="SCRIPT")stuck()},true);addEventListener("click",function(e){if(e.target.closest&&e.target.closest("[data-launch-retry]"))location.reload()})}}catch(e){}`;
