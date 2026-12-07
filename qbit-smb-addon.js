(function () {
    'use strict';

    var MEDIA_EXT = ['mp4', 'mkv', 'avi', 'mov', 'webm', 'ts', 'm4v', 'mpg', 'mpeg'];

    function initSmbAddon() {
        // 1. Добавляем поле "Путь SMB" в настройки qBittorrent (раздел Tweak)
        Lampa.SettingsApi.addParam({
            component: 'lmetorrent',
            param: {
                name: 'lmetorrentqBittorentSmbUrl',
                type: 'input',
                placeholder: 'smb://192.168.1.100/Movies',
                values: '',
                default: 'smb://192.168.1.100/Movies'
            },
            field: {
                name: 'SMB URL (папка Movies)',
                description: 'Например: smb://192.168.1.100/Movies'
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

        // 2. Функция получения файлов торрента из qBittorrent API и запуска по SMB
        function playTorrentViaSmb(torrentId, torrentTitle) {
            var baseUrl = (Lampa.Storage.field('lmetorrentqBittorentUrl') || '').replace(/\/+$/, '');
            var apiKey = Lampa.Storage.field('lmetorrentqBittorentApiKey') || '';
            var smbBase = (Lampa.Storage.field('lmetorrentqBittorentSmbUrl') || 'smb://192.168.1.100/Movies').replace(/\/+$/, '');

            if (!baseUrl || !apiKey) {
                Lampa.Bell.push({ text: 'Не настроен URL или API Key qBittorrent' });
                return;
            }

            $.ajax({
                url: baseUrl + '/api/v2/torrents/files?hash=' + encodeURIComponent(torrentId),
                method: 'GET',
                headers: {
                    'Authorization': 'Bearer ' + apiKey
                },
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

                    // Сортируем серии по имени
                    mediaFiles.sort(function (a, b) {
                        return String(a.name).localeCompare(String(b.name), undefined, { numeric: true });
                    });

                    var playlist = mediaFiles.map(function (f) {
                        // Кодируем каждый сегмент пути, сохраняя слэши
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

        // 3. Перехватываем Lampa.Select.show, чтобы добавить пункт "Смотреть (SMB)" в меню торрента
        var origSelectShow = Lampa.Select.show;
        Lampa.Select.show = function (params) {
            if (Lampa.Storage.field('lmetorrentSelect') === 'qBittorent' && params && Array.isArray(params.items)) {
                var hasResume = params.items.some(function (i) { return i && i.action === 'resume'; });
                var hasSmb = params.items.some(function (i) { return i && i.action === 'play_smb'; });

                if (hasResume && !hasSmb && params.title) {
                    // Ищем торрент по имени из заголовка модального окна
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
                                        playTorrentViaSmb(found.hash, found.name);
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
