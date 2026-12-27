/**
 * Inline registration for `public/sw.js`. Kept in a module so layout stays readable.
 */
export const SERVICE_WORKER_REGISTRATION_SCRIPT = `(function(){try{if(!('serviceWorker' in navigator))return;window.addEventListener('load',function(){navigator.serviceWorker.register('/sw.js',{scope:'/'}).then(function(reg){reg.update();}).catch(function(){});});}catch(e){}})();`;