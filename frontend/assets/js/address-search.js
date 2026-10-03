/**
 * Free address search/autofill for the delivery-address field, backed by
 * OpenStreetMap (Photon for suggestions — no API key, no billing). Works on
 * both checkout.php (fixed country, #recipientCountryCode) and addresses.php
 * (a country <select>, #recipientCountry) since both share field ids.
 */
(function() {
    'use strict';

    function getCountryCode() {
        var fixed = document.getElementById('recipientCountryCode');
        if (fixed) return (fixed.value || '').toLowerCase();
        var select = document.getElementById('recipientCountry');
        if (select && select.selectedOptions[0]) {
            return (select.selectedOptions[0].getAttribute('data-code') || '').toLowerCase();
        }
        return '';
    }

    function debounce(fn, ms) {
        var t;
        return function() {
            var args = arguments,
                ctx = this;
            clearTimeout(t);
            t = setTimeout(function() {
                fn.apply(ctx, args);
            }, ms);
        };
    }

    function initField(prefix) {
        var input = document.getElementById(prefix);
        var box = document.getElementById(prefix + '-suggestions');
        var latField = document.getElementById(prefix + '-lat');
        var lonField = document.getElementById(prefix + '-lon');
        var cityField = document.getElementById('recipientCity');
        var stateField = document.getElementById('recipientState');
        var zipField = document.getElementById('recipientZip');
        if (!input || !box) return;

        function clearBox() {
            box.innerHTML = '';
            box.hidden = true;
        }

        function renderResults(results) {
            box.innerHTML = '';
            if (!results.length) {
                box.hidden = true;
                return;
            }
            results.forEach(function(f) {
                var p = f.properties || {};
                var streetLine = [p.housenumber, p.street].filter(Boolean).join(' ') || p.name;
                var label = [streetLine, p.district, p.city, p.state, p.country].filter(Boolean).join(', ');
                var item = document.createElement('button');
                item.type = 'button';
                item.className = 'address-suggestion-item';
                item.textContent = label;
                item.addEventListener('click', function() {
                    // A street-layer match has no housenumber of its own (it
                    // represents the whole street) — keep whatever number the
                    // customer already typed rather than silently dropping it.
                    var typedNumber = (input.value.match(/^\s*(\d+[A-Za-z]?)\b/) || [])[1];
                    var houseNumber = p.housenumber || typedNumber;
                    var streetPart = [houseNumber, p.street].filter(Boolean).join(' ') || p.name || label;
                    input.value = streetPart;
                    if (cityField) cityField.value = p.city || p.town || p.village || p.district || cityField.value;
                    if (stateField) stateField.value = p.state || stateField.value;
                    if (zipField && p.postcode) zipField.value = p.postcode;
                    if (latField && f.geometry && f.geometry.coordinates) latField.value = f.geometry.coordinates[1];
                    if (lonField && f.geometry && f.geometry.coordinates) lonField.value = f.geometry.coordinates[0];
                    clearBox();
                });
                box.appendChild(item);
            });
            var attribution = document.createElement('div');
            attribution.className = 'address-suggestions-attribution';
            attribution.textContent = 'Address search © OpenStreetMap';
            box.appendChild(attribution);
            box.hidden = false;
        }

        var currentController = null;
        var latestQuery = '';

        var search = debounce(function() {
            var q = input.value.trim();
            latestQuery = q;
            if (q.length < 3) {
                clearBox();
                return;
            }

            // A slower response for an earlier keystroke can otherwise land
            // after a faster one for the current text and overwrite it with
            // stale (and sometimes wildly wrong-country) results.
            if (currentController) currentController.abort();
            currentController = new AbortController();

            var code = getCountryCode();
            // Restrict to address-precision results. Without this, Photon
            // ranks named places/POIs alongside exact addresses, and a POI
            // match carries no house number — picking one silently dropped
            // "651" from "651 North Broad Street".
            var url = 'https://photon.komoot.io/api/?q=' + encodeURIComponent(q) + '&limit=10&layer=house&layer=street';
            fetch(url, {
                signal: currentController.signal
            }).then(function(r) {
                return r.ok ? r.json() : null;
            }).then(function(data) {
                if (q !== latestQuery || !data || !data.features) {
                    return;
                }
                var features = data.features;
                if (code) {
                    features = features.filter(function(f) {
                        var cc = (f.properties && f.properties.countrycode || '').toLowerCase();
                        return cc === code;
                    });
                }
                renderResults(features);
                // A pick clears the "not found" flag from a previous submit.
                if (latField) latField.value = '';
                if (lonField) lonField.value = '';
            }).catch(function(e) {
                if (e.name !== 'AbortError') clearBox();
            });
        }, 400);

        input.addEventListener('input', search);
        document.addEventListener('click', function(e) {
            if (!box.contains(e.target) && e.target !== input) clearBox();
        });
    }

    document.addEventListener('DOMContentLoaded', function() {
        initField('recipientAddress');
    });
})();