/**
 * Runs inside the pages the viewer added as tabs, before the page itself, in the TV app and the phone app.
 *
 * Keeps ads and pop-ups out: known ad servers by name, and the many that change their name every few days by
 * how they load. On TVs it also adds a way back to JPtv, and on LG lets the arrows move
 * over the page.
 * YouTube has a script of its own (youtube.js); both are in the same file on the TV and each checks where it is.
 *
 * Kept to what a 2020 TV browser understands.
 */
(function () {
  'use strict';
  // On LG this also runs in the app's own page and in YouTube's sign-in: leave those alone.
  // An empty frame counts as part of its page: ads use one to get at a window.open nobody has changed.
  var emptyFrame = location.protocol === 'about:' && window.top !== window;
  if (window.jptvPage || !(emptyFrame || /^https?:$/.test(location.protocol))) return;
  if (/(^|\.)youtube\.com$|^accounts\.google\./.test(location.hostname)) return;

  // ---------- ads ----------

  /** Filled in when the app is built, from adhosts.txt. */
  var AD_HOSTS = [/* AD_HOSTS */];

  function parse(address) {
    try {
      return new URL(address, document.baseURI || location.href);
    } catch (e) {
      return null;
    }
  }

  function isAd(address) {
    var url = parse(address);
    var host = url ? url.hostname : '';
    return AD_HOSTS.some(function (ad) { return host === ad || host.slice(-ad.length - 1) === '.' + ad; });
  }

  /** The site this page belongs to. An empty frame has no address, so its page's counts. */
  var home = location.hostname;
  if (emptyFrame) {
    try {
      home = window.parent.location.hostname;
    } catch (e) {
      // Inside another site's frame, which keeps its address to itself.
    }
  }

  /** "a.b.example.com" and "example.com" are the same site. */
  function siteOf(host) {
    return host.split('.').slice(/\.(com?|net|org|gov|edu|ac)\.[a-z]{2}$/.test(host) ? -3 : -2).join('.');
  }

  function isElsewhere(url) {
    return !!home && /^https?:$/.test(url.protocol) && siteOf(url.hostname) !== siteOf(home);
  }

  /** Endings that cost next to nothing, which ad companies use for names they soon throw away. */
  var THROWAWAY = /\.(cfd|cyou|click|sbs|icu|rest|bond|quest|buzz|monster|mom|lol|hair|makeup|skin|beauty|boats|autos|homes|yachts|cam|pics|qpon)$/;
  /** The long codes in Adsterra's addresses. */
  var AD_PLACE = /^(?:\/[0-9a-f]{2}){3}\/[0-9a-f]{32}\.js|\/[0-9a-f]{32}\/invoke\.js/;
  /** Whose scripts other sites use without ".js" in the address. */
  var TRUSTED = /(^|\.)(google|googleapis|gstatic|googletagmanager|youtube|cloudflare|cloudflareinsights|hcaptcha|paypal|stripe|facebook|apple|jwplatform|jwplayer|jwpcdn|jsdelivr|unpkg|esm|skypack)\.(com|net|sh|dev)$/;

  /** An address on another site that has the marks of an ad. */
  function looksLikeAd(address) {
    if (isAd(address)) return true;
    var url = parse(address);
    return !!url && isElsewhere(url) && (THROWAWAY.test(url.hostname) || AD_PLACE.test(url.pathname));
  }

  /** Scripts are where the rest comes from, so another site's has to look like an ordinary one: ads leave out the ".js". */
  function isAdScript(address, element) {
    if (looksLikeAd(address)) return true;
    var url = parse(address);
    if (!url || !isElsewhere(url) || TRUSTED.test(url.hostname)) return false;
    return !/\.m?js$/.test(url.pathname) || element.hasAttribute('data-zone') || element.getAttribute('data-cfasync') === 'false';
  }

  /** The sizes ads are sold in. */
  var BANNERS = ['300x250', '336x280', '728x90', '970x90', '970x250', '468x60', '320x50', '320x100', '160x600', '120x600', '300x600'];

  function isAdFrame(address, element) {
    if (isAd(address)) return true;
    var url = parse(address);
    return !!url && isElsewhere(url) && BANNERS.indexOf(element.getAttribute('width') + 'x' + element.getAttribute('height')) >= 0;
  }
  window.jptvPage = { isAd: isAd, looksLikeAd: looksLikeAd };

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
  [['HTMLScriptElement', isAdScript], ['HTMLIFrameElement', isAdFrame]].forEach(function (kind) {
    var unwanted = kind[1];
    var type = window[kind[0]] && window[kind[0]].prototype;
    var src = type && Object.getOwnPropertyDescriptor(type, 'src');
    if (!src || !src.set) return;
    Object.defineProperty(type, 'src', {
      configurable: true,
      enumerable: true,
      get: src.get,
      set: function (address) { if (!unwanted(address, this)) src.set.call(this, address); },
    });
  });

  // Pop-ups are how these pages show the rest of their ads, and a TV has no second window to put them in.
  window.open = function () { return null; };

  function linkOf(target) {
    return target && target.closest ? target.closest('a[href]') : null;
  }

  /** The address the viewer last chose, so a page can't go to an ad on its own but a link still works. */
  var chosen = '';

  // Without pop-ups, ads press a link of their own, or lay one over the whole page.
  document.addEventListener('click', function (event) {
    var link = linkOf(event.target);
    var url = link && parse(link.href);
    if (!url || !isElsewhere(url)) return;
    var box = link.getBoundingClientRect();
    var overPage = box.width * box.height > window.innerWidth * window.innerHeight / 2 &&
      !link.textContent.trim() && !link.querySelector('img, video, picture, svg');
    if (event.isTrusted && !overPage && !isAd(link.href)) {
      chosen = link.href;
      return;
    }
    if (!event.isTrusted && !link.target && !looksLikeAd(link.href)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (overPage) link.remove();
  }, true);

  // A link that isn't in the page doesn't reach the listener above.
  if (window.HTMLElement && window.HTMLAnchorElement) {
    var press = HTMLElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () {
      var url = parse(this.href);
      if (!url || !isElsewhere(url) || !(this.target || looksLikeAd(this.href))) press.call(this);
    };
  }

  // Newer browsers also say when the page itself is about to go somewhere.
  if (window.navigation && window.navigation.addEventListener) {
    window.navigation.addEventListener('navigate', function (event) {
      var address = event.destination.url;
      if (event.cancelable && address !== chosen && looksLikeAd(address)) event.preventDefault();
    });
  }

  /** Where scripts go that must not run: one that changes documents before it has loaded is dropped. */
  var nowhere = document.implementation && document.implementation.createHTMLDocument('');

  /** Anything of an ad server that is in the page all the same. */
  function sweep() {
    [].forEach.call(document.querySelectorAll('script[src]'), function (script) {
      // Each is looked at once: a busy page changes many times a second.
      if (script.jptvSeen === script.src) return;
      script.jptvSeen = script.src;
      if (isAdScript(script.src, script)) nowhere.adoptNode(script);
    });
    [].forEach.call(document.querySelectorAll('iframe[src]'), function (frame) {
      if (isAdFrame(frame.src, frame)) frame.remove();
    });
    [].forEach.call(document.querySelectorAll('ins.adsbygoogle, [id^="google_ads_"], [id^="div-gpt-ad"]'), function (element) {
      element.remove();
    });
  }

  function whenReady(run) {
    if (document.body) run();
    else document.addEventListener('DOMContentLoaded', run);
  }

  // From the very start, so a script in the page itself is caught before it has loaded.
  if (window.MutationObserver) new MutationObserver(sweep).observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });
  whenReady(sweep);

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
