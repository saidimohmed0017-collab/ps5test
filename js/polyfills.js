/* Compatibility polyfills for older mobile browsers. Loaded first on every page. */
(function () {
  // structuredClone (Chrome <98, Safari <15.4, older Android WebView/Samsung Internet)
  if (typeof globalThis.structuredClone !== 'function') {
    var deep = function (value, seen) {
      if (value === null || typeof value !== 'object') return value;
      if (seen.has(value)) return seen.get(value);
      if (value instanceof Date) return new Date(value.getTime());
      if (value instanceof RegExp) return new RegExp(value.source, value.flags);
      if (Array.isArray(value)) {
        var arr = []; seen.set(value, arr);
        for (var i = 0; i < value.length; i++) arr[i] = deep(value[i], seen);
        return arr;
      }
      if (typeof Map !== 'undefined' && value instanceof Map) {
        var m = new Map(); seen.set(value, m);
        value.forEach(function (v, k) { m.set(deep(k, seen), deep(v, seen)); });
        return m;
      }
      if (typeof Set !== 'undefined' && value instanceof Set) {
        var s = new Set(); seen.set(value, s);
        value.forEach(function (v) { s.add(deep(v, seen)); });
        return s;
      }
      if (typeof ArrayBuffer !== 'undefined' && value instanceof ArrayBuffer) return value.slice(0);
      if (typeof ArrayBuffer !== 'undefined' && ArrayBuffer.isView(value)) {
        return value.slice ? value.slice() : new value.constructor(value);
      }
      var obj = {}; seen.set(value, obj);
      for (var key in value) {
        if (Object.prototype.hasOwnProperty.call(value, key)) obj[key] = deep(value[key], seen);
      }
      return obj;
    };
    globalThis.structuredClone = function (value) { return deep(value, new Map()); };
  }
})();
