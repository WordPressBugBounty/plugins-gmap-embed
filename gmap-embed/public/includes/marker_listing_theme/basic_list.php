<?php defined( 'ABSPATH' ) || exit; ?>
<div class="wpgmap-marker-listing" style="max-width: <?php echo esc_attr($wpgmap_map_width); ?>; margin: 20px auto 0;">
    <ul id="wpgmap_marker_list_<?php echo esc_attr($count); ?>" class="wpgmap-marker-list" role="list">
        <!-- Marker items will be appended here by JS -->
    </ul>
</div>

<script type="text/javascript">
(function() {
    function initMarkerListing_<?php echo esc_attr($count); ?>() {
        if (typeof jQuery === 'undefined') {
            if (document.readyState === 'loading') {
                document.addEventListener('DOMContentLoaded', function() {
                    setTimeout(initMarkerListing_<?php echo esc_attr($count); ?>, 10);
                });
            } else {
                setTimeout(initMarkerListing_<?php echo esc_attr($count); ?>, 25);
            }
            return;
        }

        jQuery(document).ready(function ($) {
            var markerData_<?php echo esc_attr($count); ?> = {
            action: 'wpgmapembed_p_get_markers_by_map_id',
            _wgm_p_nonce: '<?php echo esc_js(wp_create_nonce('wgm_marker_render')); ?>',
            data: {
                map_id: '<?php echo intval($wgm_map_id); ?>'
            }
        };
        var ajaxurl_<?php echo esc_attr($count); ?> = '<?php echo esc_url(admin_url('admin-ajax.php')); ?>';
        var $ul = $('#wpgmap_marker_list_<?php echo esc_attr($count); ?>');
        var markersCache_<?php echo esc_attr($count); ?> = [];

        var wgm_categories_<?php echo esc_attr($count); ?> = <?php echo wp_json_encode($data['categories']); ?>;

        function getCategoryBadges(catIds) {
            if (!catIds) return '';
            var ids = catIds.toString().split(',');
            var badges = '';
            ids.forEach(function(id) {
                var cat = wgm_categories_<?php echo esc_attr($count); ?>.find(function(c) { return c.id == id; });
                if (cat) {
                    badges += '<span class="wgm-category-badge">' + cat.name + '</span>';
                }
            });
            return badges;
        }

        function renderList(list) {
            $ul.empty();
            if (!list || list.length === 0) {
                $ul.append('<li class="wpgmap-no-results"><?php echo esc_js(__('No markers found.', 'gmap-embed')); ?></li>');
                return;
            }
            list.forEach(function (marker, idx) {
                var icon = '<?php echo esc_js(esc_url(WGM_PLUGIN_URL . 'admin/assets/images/markers/default.png')); ?>';
                if (marker.icon) {
                    if (marker.icon !== '') {
                        icon = marker.icon;
                    }
                }
                var title = marker.marker_name ? marker.marker_name : '';
                var desc = marker.marker_desc ? marker.marker_desc.replace(/(<([^>]+)>)/gi, "") : '';
                var address = marker.address ? marker.address : '';
                var liClass = (idx % 2 === 0) ? 'odd' : 'even';
                var safeTitle = $('<div>').text(title).html();
                var safeDesc = $('<div>').text(desc).html();
                var safeAddress = $('<div>').text(address).html();
                var catBadges = getCategoryBadges(marker.category_id);

                var mIdx = marker.marker_idx !== undefined ? marker.marker_idx : idx;
                var html = '<li tabindex="0" class="wgm-item-card" data-marker-idx="' + mIdx + '" role="listitem" aria-label="' + safeTitle + '">';
                
                // 1. Title
                html += '<h3 class="wgm-item-title">' + safeTitle + '</h3>';
                
                // 2. Meta Row (Icon + Address + Distance)
                html += '<div class="wgm-item-meta">';
                html += '<div class="wgm-item-meta-item">';
                html += '<img class="wgm-item-meta-icon" src="' + icon + '" alt="" loading="lazy" width="18" height="18" />';
                if (address) {
                    html += '<span class="wgm-item-address">' + safeAddress + '</span>';
                }
                html += '</div>';
                
                if (marker.distance) {
                    html += '<span class="wgm-marker-distance-badge">' + marker.distance + '</span>';
                }
                if (catBadges) {
                    html += catBadges;
                }
                html += '</div>';

                // 3. Description
                if (safeDesc) {
                    html += '<p class="wgm-item-desc">' + safeDesc + '</p>';
                }
                
                // 4. Action Row
                html += '<div class="wgm-item-actions">';
                if (wgm_config_<?php echo esc_attr($count); ?>.enable_show_on_map_icon) {
                     html += '<button type="button" class="wgm-item-action-btn wgm-action-primary wpgmap-show-btn" data-idx="' + mIdx + '" title="<?php echo esc_attr__('Show on Map', 'gmap-embed'); ?>">';
                     html += '<svg viewBox="0 0 24 24"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5z"></path></svg>';
                     html += '</button>';
                }
                if (wgm_config_<?php echo esc_attr($count); ?>.enable_get_direction_icon) {
                    html += '<button type="button" class="wgm-item-action-btn wgm-get-direction-btn" data-idx="' + mIdx + '" title="<?php echo esc_attr__('Directions', 'gmap-embed'); ?>">';
                    html += '<svg viewBox="0 0 24 24"><path d="M21.71 11.29l-9-9c-.39-.39-1.02-.39-1.41 0l-9 9c-.39.39-.39 1.02 0 1.41l9 9c.39.39 1.02.39 1.41 0l9-9c.39-.38.39-1.01 0-1.41zM14 14.5V12h-4v3H8.5v-4.5c0-.55.45-1 1-1H14V7l4 4-4 4.5z"></path></svg>';
                    html += '</button>';
                }
                html += '</div>';

                html += '</li>';
                $ul.append(html);
            });
        }

        // Centralized / deduplicated fetch markers and render marker listing
        function loadMarkersForList() {
            if (window.wgm_front && typeof window.wgm_front.fetchMarkers === 'function') {
                window.wgm_front.fetchMarkers(<?php echo esc_attr($count); ?>, {
                    map_id: '<?php echo intval($wgm_map_id); ?>',
                    ajax_url: ajaxurl_<?php echo esc_attr($count); ?>,
                    nonce: '<?php echo esc_js(wp_create_nonce('wgm_marker_render')); ?>'
                }, function (markers) {
                    markersCache_<?php echo esc_attr($count); ?> = markers || [];
                    renderList(markersCache_<?php echo esc_attr($count); ?>);
                }).fail(function () {
                    $ul.empty().append('<li class="wpgmap-no-results"><?php echo esc_js(__('Failed to load markers.', 'gmap-embed')); ?></li>');
                });
            } else {
                $.post(ajaxurl_<?php echo esc_attr($count); ?>, markerData_<?php echo esc_attr($count); ?>, function (response) {
                    try {
                        var res = typeof response === 'string' ? JSON.parse(response) : response;
                        markersCache_<?php echo esc_attr($count); ?> = res.markers || [];
                        renderList(markersCache_<?php echo esc_attr($count); ?>);
                    } catch (e) {
                        $ul.empty().append('<li class="wpgmap-no-results"><?php echo esc_js(__('Unable to load markers.', 'gmap-embed')); ?></li>');
                    }
                }).fail(function () {
                    $ul.empty().append('<li class="wpgmap-no-results"><?php echo esc_js(__('Failed to load markers.', 'gmap-embed')); ?></li>');
                });
            }
        }
        loadMarkersForList();

        // Delegated events for performance

        // Click on list item: pan + open infowindow
        $ul.on('click', 'li', function (e) {
            if ($(e.target).closest('.wgm-get-direction-btn, a').length) return;
            var $li = $(this);
            var $btn = $(e.target).closest('.wpgmap-show-btn, .wpgmap-focus-btn');
            var rawIdx = $btn.length && $btn.data('idx') !== undefined 
                ? $btn.data('idx') 
                : ($li.attr('data-marker-idx') !== undefined ? $li.attr('data-marker-idx') : $li.data('marker-idx'));
            var idx = parseInt(rawIdx, 10);
            if (isNaN(idx)) return;

            var isFocusBtn = $btn.hasClass('wpgmap-focus-btn');

            if (window.wgm_front && typeof window.wgm_front.focusMarker === 'function') {
                window.wgm_front.focusMarker(<?php echo esc_attr($count); ?>, idx, {
                    zoom: 15,
                    bounce: isFocusBtn,
                    skipInfoWindow: false
                });
                return;
            }

            var mapInstance = window['wgm_map_<?php echo esc_attr($count); ?>'];
            var markerObj = null;
            if (window.custom_markers && window.custom_markers[<?php echo esc_attr($count); ?>]) {
                markerObj = window.custom_markers[<?php echo esc_attr($count); ?>][idx];
            }
            if (!mapInstance || !markerObj) return;

            var pos = markerObj.getLatLng ? markerObj.getLatLng() : (markerObj.getPosition ? markerObj.getPosition() : null);
            var lat = pos ? (typeof pos.lat === 'function' ? pos.lat() : pos.lat) : 0;
            var lng = pos ? (typeof pos.lng === 'function' ? pos.lng() : pos.lng) : 0;

            if (typeof mapInstance.panTo === 'function') {
                try {
                    mapInstance.panTo([lat, lng]);
                } catch (e1) {
                    try {
                        mapInstance.panTo(new google.maps.LatLng(lat, lng));
                    } catch (e2) {}
                }
            }
            if (typeof mapInstance.setZoom === 'function') mapInstance.setZoom(15);

            if (window.custom_marker_infowindows && window.custom_marker_infowindows[<?php echo esc_attr($count); ?>]) {
                window.custom_marker_infowindows[<?php echo esc_attr($count); ?>].forEach(function(iw){ if(iw && iw.close) iw.close(); });
            }
            if (markerObj.openPopup) {
                markerObj.openPopup();
            } else if (window.custom_marker_infowindows && window.custom_marker_infowindows[<?php echo esc_attr($count); ?>] && window.custom_marker_infowindows[<?php echo esc_attr($count); ?>][idx]) {
                var infoWindow = window.custom_marker_infowindows[<?php echo esc_attr($count); ?>][idx];
                if (infoWindow && infoWindow.open) infoWindow.open({ anchor: markerObj, shouldFocus: false });
            }
        });

        // Keyboard support: Enter or Space on list items triggers click
        $ul.on('keydown', 'li', function (e) {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                $(this).trigger('click');
            } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                $(this).next().focus();
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                $(this).prev().focus();
            }
        });

        // Toggle "read more" when desc clicked (for long descriptions)
        $ul.on('click', '.wpgmap-marker-desc', function (e) {
            var $d = $(this);
            $d.toggleClass('expanded');
        });



        // Listen for Advanced Map Search Update
        $(window).on('wgm_search_update_<?php echo esc_attr($count); ?>', function(e, data) {
            if (data) {
                if (data.markers) {
                renderList(data.markers);
            }
            }
        });

        });
    }
    initMarkerListing_<?php echo esc_attr($count); ?>();
})();
</script>