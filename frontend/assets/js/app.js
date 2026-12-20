import { API_BASE_URL } from "./config.js";
import { initChat } from "./chat.js";
import { initMenu } from "./menu.js";
import { initNavigation } from "./navigation.js";
async function boot(){try{const response=await fetch(API_BASE_URL+"/api/auth/me",{credentials:"include"});if(!response.ok){location.href=window.location.origin+"/login.html";return;}const data=await response.json();document.documentElement.dataset.role=data.user.role;initChat();initMenu();initNavigation();}catch(_){location.href=window.location.origin+"/login.html";}}
boot();