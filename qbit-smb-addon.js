(function () {
    'use strict';

    var MEDIA_EXT = ['mp4', 'mkv', 'avi', 'mov', 'webm', 'ts', 'm4v', 'mpg', 'mpeg'];

    // --- 1. Стили для цветных бейджей ---
    function injectBadgeStyles() {
        if ($('#qbit-custom-badges-style').length) return;
        var css = `
            <style id="qbit-custom-badges-style">
                .badge-tcl-top {
                    display: inline-block;
                    background-color: #16a34a;
                    color: #ffffff;
                    font-weight: 700;
                    font-size: 0.78em;
                    padding: 2px 6px;
                    border-radius: 4px;
                    margin-right: 6px;
                    vertical-align: middle;
                    letter-spacing: 0.3px;
                }
                .badge-oled-top {
                    display: inline-block;
                    background-color: #eab308;
                    color: #111827;
                    font-weight: 700;
                    font-size: 0.78em;
                    padding: 2px 6px;
                    border-radius: 4px;
                    margin-right: 6px;
                    vertical-align: middle;
                    letter-spacing: 0.3px;
                }
                .badge-imax-top {
                    display: inline-block;
                    background-color: #2563eb;
                    color: #ffffff;
                    font-weight: 700;
                    font-size: 0.78em;
                    padding: 2px 6px;
                    border-radius: 4px;
                    margin-right: 6px;
                    vertical-align: middle;
                    letter-spacing: 0.3px;
                }
            </style>
        `;
        $('body').append(css);
    }

    // --- 2. Проверка на образ диска (BDMV / ISO / чистый Blu-Ray без Remux/Rip) ---
    function isDiscImageRelease(title) {
        var t = String(title || '');

        // Явные маркеры образов дисков
        if (/\b(bdmv|certificate|iso|blu-?ray\s*disc|full\s*blu-?ray)\b/i.test(t)) {
            return true;
        }

        // Если в названии есть "Blu-Ray" / "BluRay", но при этом НЕТ "Remux" или "Rip"
        // (например: "... / Blu-Ray (2160p)" или "... [UHD Blu-Ray]")
        var hasBluRayWord = /\bblu-?ray\b/i.test(t);
        var hasSingleFileMarker = /(remux|rip|web-?dl|hdtv)/i.test(t);

        if (hasBluRayWord && !hasSingleFileMarker) {
            return true;
        }

        return false;
    }

    // --- 3. Проверка на "Только украинский перевод" ---
    function isUkrOnlyRelease(fullText) {
        var t = String(fullText || '');
        var hasUkr = /(^|[^a-zа-яёієїґ0-9])(ukr|ua|укр|украинск[а-яё]*|українськ[а-яёієїґ]*)([^a-zа-яёієїґ0-9]|$)/i.test(t);
        if (!hasUkr) return false;

        var hasRus = /(^|[^a-zа-яё0-9])(rus|рус|русск[а-яё]*|дубляж|продубляж|лицензия|пм|пд|лм|лд|ао|ло|mvo|dvo|avo|lostfilm|hdrezka|rezka|jaskier|tvshows|rhs|red\s*head\s*sound|пифагор|мостфильм|мосфильм|кубик|ньюстудио|newstudio|novamedia|baibako|alexfilm|coldfilm|kerob|collaps|субтитры\s*рус)([^a-zа-яё0-9]|$)/i.test(t);
        return !hasRus;
    }

    // --- 4. Логика определения TCL TOP, OLED TOP и IMAX ---
    function analyzeRelease(title) {
        var t = String(title || '');
        var isImax = /\bimax\b/i.test(t);
        var is4k = /(2160p|4k|uhd)/i.test(t);
        if (!is4k) return { tcl: false, oled: false, imax: isImax };

        var hasDV = /\b(dv|dovi|dolby\s*vision)\b/i.test(t);
        var hasHDR10Plus = /hdr10\+|hdr10plus/i.test(t);
        var isP5 = /\b(p5|profile\s*5)\b/i.test(t);
        var isP7OrFEL = /\b(p7|profile\s*7|fel)\b/i.test(t);
        var isHybridOrP8 = /\b(hybrid|p8|profile\s*8)\b/i.test(t);

        var tclTop = hasDV || hasHDR10Plus;

        var oledTop = false;
        if (hasHDR10Plus) {
            oledTop = true;
        } else if (hasDV && !isP5 && !isP7OrFEL) {
            if (isHybridOrP8 || !/\b(p[57]|profile\s*[57])\b/i.test(t)) {
                oledTop = true;
            }
        }

        return { tcl: tclTop, oled: oledTop, imax: isImax };
    }

    function decorateTorrentCards() {
        $('.torrent-item').each(function () {
            var $item = $(this);
            if ($item.data('badges-checked')) return;
            $item.data('badges-checked', true);

            var $titleEl = $item.find('.torrent-item__title');
            if (!$titleEl.length) return;

            var rawTitle = $titleEl.text();
            var fullCardText = $item.text();

            // Скрываем образы Blu-Ray дисков (папки BDMV/ISO) и раздачи только с укр. переводом
            if (isDiscImageRelease(rawTitle) || isUkrOnlyRelease(fullCardText)) {
                $item.hide();
                return;
            }

            var res = analyzeRelease(rawTitle);

            var badgesHtml = '';
            if (res.tcl) {
                badgesHtml += '<span class="badge-tcl-top">★ TCL TOP</span>';
            }
            if (res.oled) {
                badgesHtml += '<span class="badge-oled-top">★ OLED TOP</span>';
            }
            if (res.imax) {
                badgesHtml += '<span class="badge-imax-top">IMAX</span>';
            }

            if (badgesHtml) {
                $titleEl.prepend(badgesHtml);
            }
        });
    }

    function playTorrentViaSmb(torrentId) {
        var baseUrl = (Lampa.Storage.field('lmetorrentqBittorentUrl') || '').replace(/\/+$/, '');
        var apiKey = Lampa.Storage.field('lmetorrentqBittorentApiKey') || '';
        var smbBase = (Lampa.Storage.field('lmetorrentqBittorentSmbUrl') || 'smb://192.168.1.100/Movies/complete').replace(/\/+$/, '');

        if (!baseUrl || !apiKey) {
            Lampa.Bell.push({ text: 'Не настроен URL или API Key qBittorrent' });
            return;
        }

        $.ajax({
            url: baseUrl + '/api/v2/torrents/files?hash=' + encodeURIComponent(torrentId),
            method: 'GET',
            headers: { 'Authorization': 'Bearer ' + apiKey },
            success: function (files) {
                if (!Array.isArray(files) || !files.length) {
                    Lampa.Bell.push({ text: 'Файлы в торренте не найдены' });
                    return;
                }

                var mediaFiles = files.filter(function (f) {
                    var ext = String(f.name || '').split('.').pop().toLowerCase();
                    return MEDIA_EXT.indexOf(ext) >= 0;
                });

                if (!mediaFiles.length) {
                    Lampa.Bell.push({ text: 'Видеофайлы не найдены' });
                    return;
                }

                mediaFiles.sort(function (a, b) {
                    return String(a.name).localeCompare(String(b.name), undefined, { numeric: true });
                });

                var playlist = mediaFiles.map(function (f) {
                    var encodedPath = String(f.name).split('/').map(encodeURIComponent).join('/');
                    return {
                        url: smbBase + '/' + encodedPath,
                        title: String(f.name).split('/').pop(),
                        timeline: false
                    };
                });

                if (playlist.length === 1) {
                    Lampa.Player.play(playlist[0]);
                    return;
                }

                var items = playlist.map(function (item, idx) {
                    var sizeText = mediaFiles[idx].size ? Lampa.Utils.bytesToSize(mediaFiles[idx].size) : '';
                    var progress = Math.round((mediaFiles[idx].progress || 0) * 100);
                    return {
                        title: '🎬 ' + item.title,
                        subtitle: progress + '% • ' + sizeText,
                        index: idx
                    };
                });

                Lampa.Select.show({
                    title: 'Выберите файл (SMB)',
                    items: items,
                    onSelect: function (selected) {
                        Lampa.Player.play(playlist[selected.index]);
                        Lampa.Player.playlist(playlist);
                    },
                    onBack: function () {
                        Lampa.Controller.toggle('content');
                    }
                });
            },
            error: function () {
                Lampa.Bell.push({ text: 'Ошибка получения списка файлов от qBittorrent' });
            }
        });
    }

    // --- 3. Инициализация настроек и перехват меню ---
    function initSmbAddon() {
        injectBadgeStyles();

        var observer = new MutationObserver(function () {
            decorateTorrentCards();
        });
        observer.observe(document.body, { childList: true, subtree: true });

        Lampa.SettingsApi.addParam({
            component: 'lmetorrent',
            param: {
                name: 'lmetorrentqBittorentSmbUrl',
                type: 'input',
                placeholder: 'smb://192.168.1.100/Movies/complete',
                values: '',
                default: 'smb://192.168.1.100/Movies/complete'
            },
            field: {
                name: 'SMB URL (папка complete)',
                description: 'Например: smb://192.168.1.100/Movies/complete'
            },
            onRender: function (item) {
                if (Lampa.Storage.field('lmetorrentSelect') === 'qBittorent' && Lampa.Storage.field('lmetorrentqBittorentTweak') === true) {
                    item.show();
                } else {
                    item.hide();
                }
            },
            onChange: function () {
                Lampa.Settings.update();
            }
        });

        var origSelectShow = Lampa.Select.show;
        Lampa.Select.show = function (params) {
            if (Lampa.Storage.field('lmetorrentSelect') === 'qBittorent' && params && Array.isArray(params.items)) {
                var hasResume = params.items.some(function (i) { return i && i.action === 'resume'; });
                var hasSmb = params.items.some(function (i) { return i && i.action === 'play_smb'; });

                if (hasResume && !hasSmb && params.title) {
                    var baseUrl = (Lampa.Storage.field('lmetorrentqBittorentUrl') || '').replace(/\/+$/, '');
                    var apiKey = Lampa.Storage.field('lmetorrentqBittorentApiKey') || '';

                    params.items.unshift({
                        title: '▶ Смотреть (SMB)',
                        action: 'play_smb',
                        onSelect: function () {
                            $.ajax({
                                url: baseUrl + '/api/v2/torrents/info',
                                method: 'GET',
                                headers: { 'Authorization': 'Bearer ' + apiKey },
                                success: function (torrents) {
                                    var found = (torrents || []).find(function (t) {
                                        return t.name === params.title || params.title.indexOf(t.name) >= 0;
                                    });
                                    if (found) {
                                        playTorrentViaSmb(found.hash);
                                    } else {
                                        Lampa.Bell.push({ text: 'Не удалось определить хэш торрента' });
                                    }
                                }
                            });
                        }
                    });
                }
            }
            return origSelectShow.apply(this, arguments);
        };
    }

    if (window.appready) {
        setTimeout(initSmbAddon, 500);
    } else {
        Lampa.Listener.follow('app', function (e) {
            if (e.type === 'ready') setTimeout(initSmbAddon, 500);
        });
    }
})();
