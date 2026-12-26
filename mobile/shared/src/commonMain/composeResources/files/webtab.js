/**
 * Runs inside the pages the viewer added as tabs, before the page itself, in the TV app and the phone app.
 *
 * Keeps known ad servers and pop-ups out. On TVs it also adds a way back to JPtv, and on LG lets the arrows move
 * over the page.
 * YouTube has a script of its own (youtube.js); both are in the same file on the TV and each checks where it is.
 *
 * Kept to what a 2020 TV browser understands.
 */
(function () {
  'use strict';
  // On LG this also runs in the app's own page and in YouTube's sign-in: leave those alone.
  if (window.jptvPage || !/^https?:$/.test(location.protocol)) return;
  if (/(^|\.)youtube\.com$|^accounts\.google\./.test(location.hostname)) return;

  // ---------- ads ----------

  /** Filled in when the app is built, from adhosts.txt. */
  var AD_HOSTS = [/* AD_HOSTS */];

  function isAd(address) {
    var host;
    try {
      host = new URL(address, location.href).hostname;
    } catch (e) {
      return false;
    }
    return AD_HOSTS.some(function (ad) { return host === ad || host.slice(-ad.length - 1) === '.' + ad; });
  }
  window.jptvPage = { isAd: isAd };

  if (window.fetch) {
    var fetch = window.fetch;
    window.fetch = function (request) {
      var address = request && request.url ? request.url : String(request);
      return isAd(address) ? Promise.reject(new TypeError('Failed to fetch')) : fetch.apply(this, arguments);
    };
  }

  if (window.XMLHttpRequest) {
    var open = XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open = function (method, address) {
      var args = [].slice.call(arguments);
      if (isAd(address)) args[1] = 'data:,';
      return open.apply(this, args);
    };
  }

  // Scripts and frames that the page adds as it goes.
  ['HTMLScriptElement', 'HTMLIFrameElement'].forEach(function (name) {
    var type = window[name] && window[name].prototype;
    var src = type && Object.getOwnPropertyDescriptor(type, 'src');
    if (!src || !src.set) return;
    Object.defineProperty(type, 'src', {
      configurable: true,
      enumerable: true,
      get: src.get,
      set: function (address) { if (!isAd(address)) src.set.call(this, address); },
    });
  });

  // Pop-ups are how these pages show the rest of their ads, and a TV has no second window to put them in.
  window.open = function () { return null; };

  /** Anything of an ad server that is in the page all the same. */
  function sweep() {
    [].forEach.call(document.querySelectorAll('iframe[src], script[src], ins.adsbygoogle, [id^="google_ads_"], [id^="div-gpt-ad"]'), function (element) {
      if (!element.src || isAd(element.src)) element.remove();
    });
  }

  function whenReady(run) {
    if (document.body) run();
    else document.addEventListener('DOMContentLoaded', run);
  }

  whenReady(function () {
    sweep();
    new MutationObserver(sweep).observe(document.documentElement, { childList: true, subtree: true });
  });

  // ---------- back to JPtv ----------

  // The rest belongs to the page itself, not to the frames in it.
  var shell = window.JptvShell;
  if (window.top !== window || (!shell && !/Web0S/.test(navigator.userAgent))) return;
  var arabic = /^ar/i.test(navigator.language || '');

  /**
   * On LG the app is the first page in the history. How far back that is can't be asked, but going too far
   * does nothing, so the first step that works is the right one.
   */
  function leave() {
    if (shell) return shell.close();
    var steps = history.length - 1;
    history.go(-steps);
    var timer = setInterval(function () {
      if (--steps < 1) return clearInterval(timer);
      history.go(-steps);
    }, 400);
  }
  window.jptvPage.leave = leave;

  function typing() {
    var focused = document.activeElement;
    return !!focused && (/^(INPUT|TEXTAREA|SELECT)$/.test(focused.tagName) || focused.isContentEditable);
  }

  /** Moves to the nearest link or button that way; scrolls when there is none. */
  function move(dx, dy) {
    var focused = document.activeElement;
    var from = focused && focused !== document.body ? focused.getBoundingClientRect() : { left: 0, top: 0, width: 0, height: 0 };
    var x = from.left + from.width / 2;
    var y = from.top + from.height / 2;
    var best = null;
    var bestScore = Infinity;
    [].forEach.call(document.querySelectorAll('a[href], button, input, select, textarea, video[controls], [tabindex="0"], [role="button"]'), function (element) {
      var box = element.getBoundingClientRect();
      if (element === focused || !box.width || !box.height || box.bottom < 0 || box.top > window.innerHeight * 1.5) return;
      var ahead = (box.left + box.width / 2 - x) * dx + (box.top + box.height / 2 - y) * dy;
      var aside = Math.abs((box.left + box.width / 2 - x) * dy) + Math.abs((box.top + box.height / 2 - y) * dx);
      if (ahead > 4 && ahead + aside * 2 < bestScore) {
        bestScore = ahead + aside * 2;
        best = element;
      }
    });
    if (!best) return window.scrollBy(dx * 300, dy * 300);
    if (best.tabIndex < 0) best.tabIndex = 0;
    best.focus();
    best.scrollIntoView({ block: 'nearest' });
  }

  var ARROWS = { 37: [-1, 0], 38: [0, -1], 39: [1, 0], 40: [0, 1] };
  var held = 0;

  window.addEventListener('keydown', function (event) {
    // Back on LG and Android. A short press goes to the previous page, which in the end is JPtv.
    if (event.keyCode === 461 || event.keyCode === 27) {
      event.preventDefault();
      if (event.repeat) {
        if (++held === 6) leave();
        return;
      }
      held = 0;
      if (typing()) return document.activeElement.blur();
      if (shell) shell.back();
      else history.back();
    }
  }, true);

  // Android's web view moves by arrows on its own. This one comes last, so a page made for TVs can do it its own way.
  if (!shell) {
    window.addEventListener('keydown', function (event) {
      var arrow = ARROWS[event.keyCode];
      if (event.defaultPrevented || !arrow || typing()) return;
      event.preventDefault();
      move(arrow[0], arrow[1]);
    });
  }

  whenReady(function () {
    var style = document.createElement('style');
    style.textContent = ':focus { outline: 4px solid #f0c35a !important; outline-offset: 2px; }';
    document.head.appendChild(style);

    var button = document.createElement('div');
    button.textContent = arabic ? 'JPtv: اضغط مطولاً على رجوع' : 'JPtv: hold Back';
    button.dir = arabic ? 'rtl' : 'ltr';
    button.style.cssText =
      'position:fixed;top:3%;right:3%;z-index:2147483647;padding:14px 26px;border-radius:40px;cursor:pointer;' +
      'background:rgba(24,18,10,.92);color:#fde59a;border:2px solid #c89a3f;font:600 24px sans-serif;transition:opacity .3s';
    button.addEventListener('click', function (event) {
      event.stopPropagation();
      leave();
    }, true);
    document.body.appendChild(button);
    var timer;
    function show(time) {
      button.style.opacity = '1';
      button.style.pointerEvents = 'auto';
      clearTimeout(timer);
      timer = setTimeout(function () {
        button.style.opacity = '0';
        button.style.pointerEvents = 'none';
      }, time);
    }
    show(6000);
    window.addEventListener('mousemove', function () { show(3000); }, true);
  });
})();
