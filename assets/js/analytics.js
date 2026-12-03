(function () {
  'use strict';
  if (window.CiuffoAnalytics) return;
  var endpoint = 'https://ciuffo-dashboard.vercel.app/api/analytics/collect';
  var preference = 'ciuffo-analytics-consent-v1';
  var visitorKey = 'ciuffo-analytics-visitor-v1';
  var sessionKey = 'ciuffo-analytics-session-v1';
  var enabled = false, visitor, session, started, queue = [], scrolls = {};
  function read(storage, key) { try { return storage.getItem(key); } catch (_) { return null; } }
  function save(storage, key, value) { try { storage.setItem(key, value); } catch (_) {} }
  function remove(storage, key) { try { storage.removeItem(key); } catch (_) {} }
  function uuid(storage, key) { var id = read(storage,key); if (!/^[a-f0-9-]{36}$/.test(id || '')) { id = crypto.randomUUID(); save(storage,key,id); } return id; }
  function track(name, value) {
    if (!enabled) return;
    var e = {id:crypto.randomUUID(),visitor:visitor,session:session,name:name,path:location.pathname,at:new Date().toISOString(),device:innerWidth<768?'mobile':innerWidth<1024?'tablet':'desktop'};
    if (value !== undefined) e.value=value;
    try { if (document.referrer) e.referrer=new URL(document.referrer).origin; } catch (_) {}
    queue.push(e); flush();
  }
  function flush() {
    if (!enabled || !queue.length) return;
    var batch = queue.splice(0,20);
    fetch(endpoint,{method:'POST',credentials:'omit',headers:{'Content-Type':'application/json'},body:JSON.stringify({site:'ciuffo_portfolio',consent:true,events:batch}),keepalive:true}).then(function(r){
      if (r.status>=500 || r.status===429) queue=queue.concat(batch).slice(-20);
    }).catch(function(){queue=queue.concat(batch).slice(-20);});
  }
  function start() {
    if (enabled || navigator.globalPrivacyControl || navigator.doNotTrack==='1') return;
    visitor=uuid(localStorage,visitorKey); session=uuid(sessionStorage,sessionKey);
    enabled=true; started=Date.now(); track('page_view');
  }
  function choose(allow, panel, trigger) {
    save(localStorage,preference,allow?'accepted':'rejected');
    if (allow) start(); else { enabled=false;queue=[];remove(localStorage,visitorKey);remove(sessionStorage,sessionKey); }
    panel.remove();
    if (trigger) trigger.focus({ preventScroll: true });
  }
  function show(trigger) {
    var existing = document.getElementById('analytics-consent');
    if (existing) {
      if (trigger) existing.querySelector('button').focus();
      return;
    }
    var panel = document.createElement('section');
    panel.id = 'analytics-consent';
    panel.setAttribute('aria-label', 'Preferenze statistiche');
    var message = document.createElement('p');
    message.textContent = 'Posso misurare visite e clic per migliorare il portfolio? Puoi cambiare scelta in fondo alla pagina.';
    panel.appendChild(message);

    var actions = document.createElement('div');
    var buttons = ['Rifiuta', 'Accetta statistiche'].map(function (label, index) {
      var button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      button.onclick = function () { choose(index === 1, panel, trigger); };
      actions.appendChild(button);
      return button;
    });
    panel.appendChild(actions);
    var header = document.querySelector('.site-header');
    var footer = trigger && trigger.closest('footer');
    if (footer) footer.before(panel);
    else if (header) header.after(panel);
    else document.body.prepend(panel);
    if (trigger) buttons[0].focus();
  }
  window.CiuffoAnalytics={preferences:show,track:track};
  document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[href]');if(!a)return;var href=a.getAttribute('href');var contact=/^(mailto:|tel:|https:\/\/(?:www\.)?linkedin\.com\/in\/)/.test(href);if(contact)track('contact_click');if(contact||a.matches('.action-button,.button,.btn,[data-analytics-cta]'))track('cta_click');});
  window.addEventListener('scroll',function(){if(!enabled)return;var h=document.documentElement.scrollHeight-innerHeight;var depth=h>0?100*scrollY/h:100;[25,50,75,100].forEach(function(n){if(depth>=n&&!scrolls[n]){scrolls[n]=true;track('scroll_'+n);}});},{passive:true});
  function time(){if(enabled){track('page_time',Math.min(86400000,Date.now()-started));started=Date.now();}}
  document.addEventListener('visibilitychange',function(){if(document.visibilityState==='hidden')time();});
  window.addEventListener('pagehide',time);
  window.addEventListener('storage',function(e){if(e.key===preference&&e.newValue!=='accepted'){enabled=false;queue=[];}});
  function init() {
    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'analytics-preferences';
    button.textContent = 'Preferenze statistiche';
    button.onclick = function () { show(button); };
    var footer = document.querySelector('footer') || document.body;
    footer.appendChild(button);

    var consent = read(localStorage, preference);
    if (consent === 'accepted') start();
    else if (!consent && !navigator.globalPrivacyControl && navigator.doNotTrack !== '1') show();
  }
  if(document.readyState!=='complete')document.addEventListener('DOMContentLoaded',init);else init();
})();
