import { initChat } from "./chat.js";
import { initMenu } from "./menu.js";
import { initNavigation } from "./navigation.js";
async function boot(){try{const response=await fetch("/api/auth/me",{credentials:"same-origin"});if(!response.ok){location.href="/login.html";return;}const data=await response.json();document.documentElement.dataset.role=data.user.role;initChat();initMenu();initNavigation();}catch(_){location.href="/login.html";}}
boot();