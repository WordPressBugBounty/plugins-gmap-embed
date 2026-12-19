=== Easy Map Builder – OpenStreetMap, Google Maps, Leaflet, Azure, Stadia, MapTiler & Store Locator (Formerly WP Google Map) ===
Contributors: milonfci
Donate link: https://www.paypal.com/cgi-bin/webscr?cmd=_s-xclick&hosted_button_id=ZBERRKARGNEYA
Tags: map, google maps, openstreetmap, leaflet, store locator
Requires at least: 5.0.0
Tested up to: 7.2
Version: 2.1.0
Stable tag: 2.1.0
Requires PHP: 7.2
Text Domain: gmap-embed
License: GPLv2 or later
License URI: http://www.gnu.org/licenses/gpl-2.0.html

No-API-key OpenStreetMap & Leaflet maps, plus Google, Azure, Stadia, MapTiler, LocationIQ, WMS, store locator, directions & marker listings.

== Description ==

**Easy Map Builder** *(formerly WP Google Map)* is an all-in-one, lightweight, multi-engine interactive map builder for WordPress. Launch responsive maps in seconds using **OpenStreetMap & Leaflet completely free with zero API key or billing account**, or connect **Google Maps Platform, Microsoft Azure Maps, Stadia Maps, MapTiler, LocationIQ, or Custom XYZ / OGC WMS Tile Servers** through a guided 6-Card Quick Setup Wizard.

Whether you need a simple contact page map, a multi-engine layout on a single page, or a searchable store locator with multi-waypoint directions and marker listings, Easy Map Builder provides a modern visual builder with zero coding required.

**[Get Easy Map Builder Pro version (Starting from $19 only)](https://wpgooglemap.com/pricing?utm_source=gmap-embed&utm_medium=wordpress-plugin&utm_campaign=upgrade-to-pro&utm_content=readme-get-pro)**

= Demos, Video Tutorials & Support =
* **Demos:** [See all Map Demos](https://wpgooglemap.com/demos?utm_source=gmap-embed&utm_medium=wordpress-plugin&utm_campaign=demos&utm_content=readme-demos-list)
* **Quick Installation Guide:** [Watch Setup Video](https://www.youtube.com/watch?v=1G2VksP-uX0)
* **Full Setup and Basics:** [Watch Walkthrough Video](https://www.youtube.com/watch?v=ErRy5lqTPjY)
* **Documentation:** [Complete Help Manual](https://wpgooglemap.com/documentation?utm_source=gmap-embed&utm_medium=wordpress-plugin&utm_campaign=documentation&utm_content=readme-doc-list)
* **Troubleshooting:** [How to identify and fix Map loading problems?](https://wpgooglemap.com/documentation/how-to-debug-or-identify-the-map-loading-problems-in-admin-panel?utm_source=gmap-embed&utm_medium=wordpress-plugin&utm_campaign=documentation&utm_content=readme-troubleshoot-list)
* **Email Support:** **milonfci@gmail.com**

**Note:** Brand-new sites work out of the box with free keyless OpenStreetMap & Leaflet. If you choose Google Maps, [Google Cloud Platform](https://cloud.google.com/maps-platform/pricing) provides up to **$200 USD free monthly credit**.

= Supported Map, Geocoding & Routing Engines =
* **OpenStreetMap / Leaflet (Default — 100% Free, Zero API Key):** Instant setup using OpenStreetMap HTTP/2 raster tiles, compliant Nominatim address search with two-tier caching, and OSRM / OpenRouteService turn-by-turn routing.
* **Google Maps Platform:** Full Roadmap, Satellite, Hybrid & Terrain views, interactive Street View with Pegman, Google Places autocomplete, Snazzy/custom JSON map themes, and Google Directions.
* **Microsoft Azure Maps (Enterprise):** Cloud-native Azure Maps Web SDK v3 (`atlas.microsoft.com`), 8 built-in vector/satellite styles, Azure Search autocomplete, and Azure Route Directions with a single subscription key.
* **Stadia Maps:** High-contrast modern cartography including Alidade Smooth, Dark Mode, Outdoors, and Stamen Toner styles.
* **MapTiler:** Crisp Streets v2, global high-resolution Satellite photography, and Topo elevation contour maps.
* **LocationIQ (1-Token Full Suite):** Single access token for Streets, Dark & Light map tiles, fast address autocomplete, and directions routing (with generous daily free tier).
* **Custom Tile Server (XYZ & OGC WMS):** Connect any custom XYZ tile URL template (`{z}/{x}/{y}`) or OGC WMS endpoint (`GetMap`), plus built-in **Test Key / Test Server URL** diagnostics right inside Settings.

= Features of Lite Version (FREE) =
* **Multi-Map Engine Support** across 7 engines & tile systems with automatic keyless onboarding for new installs
* **Visual 6-Card Quick Setup Wizard** to pick an engine, validate credentials, and set language/region cleanly
* **Per-Map Engine Override** — display OpenStreetMap, Google Maps, Azure Maps, or Custom WMS maps independently on the same page
* **Sticky Live Map Editor Preview** — adjust zoom (`1–22`), map height/width, center coordinates, map types/styles, and controls with real-time preview
* **Advanced Map Controls** — toggle Zoom, Pan, Map Type, Fullscreen, Street View / Pegman, Mouse Wheel Zoom, Dragging, and Double-Click Zoom
* **Interactive Markers** — drag-to-pin placement, address autocomplete search, clickable InfoWindows, external CTA button (`Open in New Tab`), marker thumbnail lightbox, and **YouTube video modal preview**
* **100+ Included Marker Icons** plus custom marker icon upload
* **Universal Builder & Theme Compatibility** — works cleanly inside **Elementor** (Shortcode & Text Editor widgets), **Gutenberg**, Classic Editor, Sidebar Widgets, Block Themes (Twenty Twenty-Five), and Classic/Hybrid Themes
* **On-Demand Frontend Asset Loading** — enqueues engine scripts and stylesheets only on pages containing maps for optimal Core Web Vitals
* **Localization & Developer Options** — Map Language & Regional Area settings, Distance Unit (`km` / `miles`), and Custom CSS & JS fields

= Features of Premium Version (PRO) =
* **Unlimited Maps & Unlimited Markers** — create as many maps and pins as your directory or business needs
* **Advanced Store Locator** — search by address, title/keyword, or radius distance (`1–500 km` or `miles`) with customizable radius circle colors, strokes, and opacity
* **Modern Directions Drawer & Legacy Directions Box** — interactive side drawer or inline directions box supporting **Driving, Walking, Cycling, and Transit** modes
* **Multi-Waypoint Routing & Route Avoidances** — add intermediate stops (`Add Waypoint`), toggle **Avoid Tolls**, **Avoid Highways**, and **Avoid Ferries**, use **Use My Location** HTML5 geolocation (HTTPS), and enjoy server-cached routes
* **4 Responsive Marker Listing Themes** — display markers cleanly in **Basic List**, **Basic Table**, searchable/sortable **Advanced Table (DataTables)**, or touch-friendly **Carousel (Swiper)** layouts
* **Flexible Listing Placement** — position marker lists **Above Map**, **Below Map**, **Left of Map**, or **Right of Map**
* **Hierarchical Categories & Real-Time Filtering** — Parent & Child categories with configurable multi-select (`AND` / `OR`) filtering
* **Custom Styled Map Theme Presets** — 50+ built-in Google Maps JSON themes plus custom JSON style support
* **1-Click Clone Map & Clone Marker** — duplicate complete maps or individual markers effortlessly
* **JSON & CSV Export / Import** — back up, migrate, merge, or replace maps, markers, icons, and nested categories with dry-run preview
* **Role-Based Access Control** — configure `Minimum Role for Map Editor` while strictly locking Settings and Quick Setup to Administrators

= Shortcode & PHP Usage =
Embed any map using Gutenberg, Elementor (Shortcode or Text Editor widget), Classic Editor, or Widgets:
`[gmap-embed id="YOUR_MAP_ID"]`

Render directly inside WordPress PHP templates:
`<?php echo do_shortcode('[gmap-embed id="YOUR_MAP_ID"]');?>`

= Popular Use Cases =
* **Store Locator & Branch Finder:** Help customers find nearby shops with address autocomplete, radius filtering, and category tags.
* **Contact Us & Office Pages:** Embed clean, keyless OpenStreetMap or branded Google/Azure maps without complex setup.
* **Real Estate & Property Directories:** Showcase listings with custom pin icons, photo lightboxes, YouTube property tour modals, and sortable tables or carousels.
* **Travel, Events & Tourism Route Maps:** Map venues, stops, and turn-by-turn multi-waypoint visitor directions.
* **Service Coverage & GIS Overlays:** Display delivery zones or specialized map data using Custom XYZ or OGC WMS tile servers.

== Installation ==

Installing Easy Map Builder takes under a minute:

1. **Upload or Search:** Install directly from **Plugins -> Add New Plugin** in your WordPress Dashboard, or upload the `gmap-embed` folder to `/wp-content/plugins/`.
2. **Activate:** Activate the plugin from the **Plugins** menu.
3. **Choose Your Map Engine:** Follow **Quick Setup** — select **OpenStreetMap & Leaflet** to start immediately with **zero API key**, or enter an API key for Google Maps, Microsoft Azure Maps, Stadia Maps, MapTiler, or LocationIQ.
4. **Create Your Map:** Go to **Add New**, position your markers on the Sticky Live Preview, and click Save.
5. **Embed Anywhere:** Copy `[gmap-embed id="YOUR_MAP_ID"]` and paste it into any Post, Page, Elementor widget, Gutenberg block, or Sidebar Widget.

For a detailed walkthrough, see our **[Complete Installation Guide](https://wpgooglemap.com/documentation/wp-google-map-quick-installation?utm_source=gmap-embed&utm_medium=wordpress-plugin&utm_campaign=documentation&utm_content=readme-install-tab)**.

== Frequently Asked Questions ==

= Do I need a Google Maps API key or credit card to use this plugin? =
No. Brand-new installs default to **OpenStreetMap & Leaflet**, which works completely free out of the box without any API key or billing account. If you choose Google Maps instead, Google Cloud provides up to $200 in monthly free credit.

= Which map, geocoding, and routing engines are supported? =
You can choose from **OpenStreetMap / Leaflet** (keyless default), **Google Maps Platform**, **Microsoft Azure Maps** (Web SDK v3 with 8 vector/satellite styles), **Stadia Maps**, **MapTiler**, **LocationIQ** (single-token suite), and **Custom Tile Servers (XYZ `{z}/{x}/{y}` & OGC WMS)**. Built-in geocoding and routing support **Nominatim** (with two-tier caching), **OSRM**, **OpenRouteService**, **LocationIQ**, **Azure Maps**, and **Google Places/Directions**, complete with **Test Key / Test Server URL** diagnostics.

= How do I get my own Google Maps API key if I want to use Google Maps? =
Follow our **[step-by-step API key guide](https://wpgooglemap.com/documentation/how-to-get-google-map-api-key?utm_source=gmap-embed&utm_medium=wordpress-plugin&utm_campaign=documentation&utm_content=readme-faq)** or watch our **[video tutorial](https://youtu.be/ErRy5lqTPjY?t=23)**.

= How do I create a map and embed it into a page, post, or sidebar? =
Open **Add New** in your map dashboard, adjust map center, zoom (`1–22`), dimensions, and controls using the Sticky Live Editor Preview, add your marker(s), and paste `[gmap-embed id="123"]` into any page, post, Elementor widget, Gutenberg block, or sidebar widget.

= Can I embed multiple maps or mix different map engines on one page? =
Yes. Pro unlocks unlimited maps, and **Per-Map Engine Override** lets you embed different engines (such as OpenStreetMap, Google Maps, Azure Maps, and Custom WMS) independently on the same page with zero conflicts. Scripts load on demand only on pages that contain maps.

= Can I add multiple markers, custom icons, photos, links, and YouTube videos? =
Lite supports 1 marker per map, while Pro allows unlimited markers per map. Every marker supports drag-to-pin placement, address autocomplete, 100+ built-in icons or custom uploaded icons, an external action link (`Open in New Tab`), marker image lightbox popup, and automatic YouTube video card + modal playback inside InfoWindows.

= Does it include visitor directions, waypoints, and route avoidance options? =
Yes. Pro supports both a sleek slide-out **Modern Directions Drawer** and a **Legacy Directions Box** with **Driving, Walking, Bicycling, and Transit** travel modes, **Multi-Waypoints (`Add Waypoint`)**, **Avoid Tolls / Highways / Ferries** checkboxes, one-click **Use My Location** geolocation over HTTPS, and server-side route caching.

= How do Store Locator search and Radius Filtering work? =
When enabled on a map, visitors can filter markers by address autocomplete, marker title/keyword search, and customizable **radius distance** (`1–500 km` or `miles`), complete with customizable radius circle stroke and fill colors.

= What Marker Listing themes and placements are available? =
Pro includes 4 responsive listing styles: **Basic List**, **Basic Table**, searchable/sortable **Advanced Table (DataTables)**, and touch-friendly **Carousel (Swiper)**. You can place listings **Above Map**, **Below Map**, **Left of Map**, or **Right of Map**.

= Can I group markers by categories and let visitors filter them live? =
Yes. Pro supports nested **Parent & Child Categories** and real-time frontend category filtering with selectable **AND / OR** matching logic.

= Can I connect a Custom Tile Server (XYZ or OGC WMS) or apply map themes? =
Yes. Under Custom Tile Server, you can connect both `{z}/{x}/{y}` XYZ templates and OGC `WMS` map servers with built-in reachability testing. Built-in visual styles are also included for Google Maps (50+ JSON presets + custom JSON styles), Azure Maps, Stadia Maps, MapTiler, and LocationIQ, along with Custom CSS & JS boxes.

= Does it work with Elementor, Gutenberg, Block Themes, and mobile screens? =
Yes. All maps, drawers, popups, and controls are responsive across desktop and mobile devices and tested with **Elementor** (Shortcode & Text Editor widgets with `wpautop`-safe script handling), **Gutenberg**, Classic Editor, Block Themes (such as Twenty Twenty-Five), and Classic/Hybrid Themes (such as Astra and Twenty Twenty-One).

= Can I clone maps or export and import my map data? =
Yes. Pro includes **1-Click Clone Map** and **Clone Marker**, plus full **JSON & CSV Export/Import** (supporting Merge or Replace mode and dry-run preview) while preserving markers, icons, settings, and parent/child category hierarchies.

= Will upgrading from v2.0.1 break existing Google Maps sites, and can I control editor permissions? =
Upgrading from v2.0.1 preserves Google Maps as your active engine along with all existing maps, markers, categories, and Pro licenses without forcing Setup Wizard redirects. You can also choose `Minimum Role for Map Editor` in General Settings while keeping plugin Settings and Quick Setup restricted to Administrators (`manage_options`).

= Why was WP Google Map renamed to Easy Map Builder? Will my existing maps keep working? =
Yes — all existing `[gmap-embed]` shortcodes, Google Maps API keys, markers, categories, and settings remain 100% compatible without any manual changes. We updated the display name to **Easy Map Builder** in v2.1.0 to reflect support for 7+ map engines (OpenStreetMap/Leaflet, Google Maps, Microsoft Azure Maps, Stadia Maps, MapTiler, LocationIQ, and Custom Tile Servers).
== Third-Party Services ==

This plugin integrates with and connects to external third-party services to render maps, geocode addresses, and calculate routing directions depending on the map engine and service providers configured by the site administrator:

* **Google Maps Platform**
  * Service: Maps JavaScript API, Places API, and Directions API for rendering Google Maps, address search autocomplete, and driving directions.
  * Terms of Service: https://cloud.google.com/maps-platform/terms
  * Privacy Policy: https://policies.google.com/privacy

* **OpenStreetMap**
  * Service: Standard map tiles and geographical data provided by the OpenStreetMap Foundation.
  * Terms of Use: https://wiki.osmfoundation.org/wiki/Terms_of_Use
  * Privacy Policy: https://wiki.osmfoundation.org/wiki/Privacy_Policy

* **Nominatim (OpenStreetMap Foundation)**
  * Service: Forward and reverse address geocoding. Requests are strictly routed through our server-side two-tier cache with a custom User-Agent to respect rate limits.
  * Usage Policy: https://operations.osmfoundation.org/policies/nominatim/
  * Privacy Policy: https://wiki.osmfoundation.org/wiki/Privacy_Policy

* **OpenRouteService**
  * Service: Turn-by-turn driving, cycling, and walking directions and route polyline calculation.
  * Terms of Service: https://openrouteservice.org/terms-of-service/
  * Privacy Policy: https://heigit.org/privacy-policy/

* **OSRM (Project-OSRM)**
  * Service: Open Source Routing Machine routing API for driving routes and navigation directions.
  * Terms of Use: http://project-osrm.org/
  * Project Repository: https://github.com/Project-OSRM/osrm-backend

* **LocationIQ**
  * Service: Optional map tiles, forward/reverse geocoding, and routing directions API provider.
  * Terms of Service: https://locationiq.com/terms
  * Privacy Policy: https://locationiq.com/privacy

* **Microsoft Azure Maps**
  * Service: Azure Maps Web SDK v3 (`atlas.microsoft.com`), address search/reverse geocoding API, and route directions API when Microsoft Azure Maps is selected.
  * Terms of Service: https://azure.microsoft.com/en-us/support/legal/
  * Privacy Policy: https://privacy.microsoft.com/en-us/privacystatement

* **Stadia Maps**
  * Service: Map raster tile CDN (`tiles.stadiamaps.com`) when Stadia Maps is configured as the map engine.
  * Terms of Service: https://stadiamaps.com/terms-of-service/
  * Privacy Policy: https://stadiamaps.com/privacy/

* **MapTiler**
  * Service: Map raster tile CDN (`api.maptiler.com`) when MapTiler is configured as the map engine.
  * Terms of Service: https://www.maptiler.com/terms/
  * Privacy Policy: https://www.maptiler.com/privacy-policy/

* **Fallback Routing & Tile CDNs (Optional / Automatic Fallback)**
  * Service: Community OpenStreetMap routing (`routing.openstreetmap.de`), fallback raster tiles (**CARTO**, **ESRI World Street Map**, **OSM France HOT**), or administrator-configured Custom Tile Server (XYZ / OGC WMS) and custom OSRM endpoints.
  * Terms & Privacy: Respective provider policies apply when fallback or custom endpoints are enabled by the site administrator.

* **Appsero Telemetry SDK (Optional, User Opt-In Only)**
  * Service: Collects diagnostic telemetry **only when an administrator explicitly opts in** via the admin notice; zero data is collected by default without consent.
  * Privacy Policy: https://appsero.com/privacy-policy/

== Upgrade Notice ==

= 2.1.0 =
Introduces Multi-Map Engine support (OpenStreetMap/Leaflet, Azure Maps, Stadia Maps, MapTiler, LocationIQ, Custom Tile Servers). Existing 2.0.1 Google Maps sites preserve full compatibility.


== Screenshots ==

1. **Dashboard**: Quick Setup Wizard with 6 Map Engines.
2. **Map Editor**: Sticky Live Preview interface for creating and configuring maps.
3. **Marker Settings**: Adding and customizing markers with description, image lightbox, YouTube modal, and icons.
4. **Marker Listing**: Configuring Marker Listing themes and placement layouts.
5. **Store Locator**: Configuring Store Locator search, category filters, and radius circle settings.
6. **Category Settings**: Creating and managing hierarchical Parent & Child Categories.
7. **Settings**: Exporting existing Maps, Markers & Categories (JSON / CSV).
8. **Settings**: Importing bulk Maps & Markers with dry-run preview.
9. **Shortcode Copy**: Easy one-click copy-to-clipboard for map shortcodes.
10. **Page Editor**: Searching and inserting shortcodes in pages, posts, Gutenberg, or Elementor.
11. **Page Editor**: Shortcode widget integration.
12. **Frontend View**: Responsive multi-engine map view with InfoWindows and directions.
13. **General & Advanced Settings**: Plugin-wide engines, providers, roles, and diagnostic settings.

== Changelog ==


= 2.1.0 =
* **Feature:** Introduced Multi-Map Engine support — choose between Google Maps, OpenStreetMap / Leaflet (keyless, no API key required), Microsoft Azure Maps, Stadia Maps, MapTiler, LocationIQ, and Custom Tile Servers (XYZ & OGC WMS).
* **Feature:** Added multi-provider address search & directions support (Nominatim with two-tier caching, OpenRouteService, OSRM, LocationIQ, and Azure Maps routing) with travel modes, route avoidances, and multi-waypoint support.
* **Improvement:** Redesigned Setup Wizard onboarding with engine selection cards, Sticky Admin Map Editor with live map controls preview, active settings tab persistence, and on-demand frontend asset loading.
* **Improvement:** Optimized marker loading performance and improved frontend directions, InfoWindows, Elementor/page-builder compatibility, and UI isolation across WordPress themes.
* **Security:** Security enhancement.

= 2.0.1 =
* Tested upto wp 7.2

= 2.0.0 =
* Security enhancement.

= 1.9.9 =
* **Fix:** Street View Pegman control not displaying on frontend map preview fixed.
* **Feature:** Added live preview for map controls and custom positions in Admin Map Editor.
* **Improvement:** Preserved default control positions when Global/Default is selected.
* **Compatibility:** Fixed theme style conflicts with map controls and tiles across different themes.

= 1.9.8 =
* **Feature:** Enhanced YouTube video embedding support in Marker InfoWindows (Admin preview and Frontend).
* **Feature:** Automatic conversion of raw YouTube URLs (watch links, youtu.be, and iframe embeds) into responsive thumbnail cards with play overlay.
* **Feature:** Built-in responsive modal player opening outside Maps InfoWindow sandbox for seamless video playback.
* **Compatibility:** Theme-isolated styling for video preview cards and modal overlay across all WordPress themes.
= 1.9.7 =
* Clone Map including Markers and related settings
* Clone Marker including related settings
= 1.9.6 =
* **Quick Fix** Classic widget shortcode preview issue fixed.

= 1.9.5 =
* **Feature:** Added "Advanced Store Locator".
* **Feature:** Added "Category Add/Edit/Tag with Marker UI".
* **Feature:** Added "Marker Listing" with customized position and layout.
* **Feature:** Added "Title/Label Search" for marker listing.
* **Feature:** Added "Soring by Distance and related address fields" for marker listing.
* **Feature:** Added "Customized Animation" for the Markers.
* **Feature:** Added "Modern Direction Drawer UI" with sleek side-panel experience.
* **Feature:** Added "Get Directions" link directly inside Marker InfoWindows.
* **Feature:** Added Sample download links for CSV/JSON imports.
* **UI/UX:** Added modern tab-based Settings UI (General, Advance, Export, Import, Marker).
* **Security:** Enhanced direct file access protection for all core PHP files.
* **Security:** Scheduled security enhancements.

= 1.9.4 =
* Scheduled security enhancements.

= 1.9.3 =
* Early load of textdomain compatibility issue fixed.

= 1.9.2 =
* Settings added for minimum set for Map plugin use.
* On Plugin acitvation redirection disabled.

= 1.9.1 =
* Google Mapi API loading without callback warning fixed
* API key generate via Google Maps Platform implemented
* Appsero client updated to latest version
* Minor bugs fixing

= 1.9.0 =
* Auto-Complete/Auto suggestion option added for direction From/To input field
* Added Distance Unit (Miles and KM) configurable
* UI modified for better experience.
* Google Mapi API loading without callback warning fixed
* API key generate via Google Maps Platform implemented
* Appsero client updated to latest version

= 1.8.9 =
* Copy to clipboard for map shortcode
* Default markers bundle added
* CADATA introduced for frontend


= 1.8.8 =
* New UI screenshots updated in wp.org
* Map Theme option introduced including custom theme JSON.

= 1.8.6 =
* Marker content update issue fixing
* Code optimized with WordPress Standard
* Ajax Datatable js error fixing

= 1.8.5 =
* Code Optimization
* Security enhancement

= 1.8.4 =
* CSRF issue fixing
* Tabs UI update
* Marker Icon preview issue fixing
* DB query and code optimized

= 1.8.3 =
* Ajax Security issues resolved
* Marker Edit page minor bug fixing

= 1.8.2 =
* Clickable marker infowindow introduced.

= 1.8.1 =
* Hot fix: Security issue fixed.

= 1.8.0 =
* Multiple Marker system introduced.
* Complete Admin UI updated for a better experience.
* Datatable introduced for Map and Marker listing.
* Added advanced option for API load restriction, prevent other map API loading with user consent.
* Support page modified for better support.
* Marker Description and Image attachment support implemented.
* Security improvement.

= 1.7.7 =
* Minor bug fixing
* Autoloader class implemented
* Map control options added(disable zoom, disable street view option, disable drag, disable double click zoom, disable pan control)
* Security improvement
* Appsero SDK implement for prompt support to users


= 1.7.6 =
* Google Map Info Window auto focus bug fixed cause by google map last update

= 1.7.5 =
* media_buttons_context deprecated issue resolving
* Review system modification, made standard
* Code re-organize with trait system
* Admin UI updated to more user friendly
* In case of shortcode not found shown a custom message only for logged in admin user
* According to plugin guide updated code and optimized

= 1.7.4 =
* Setup Wizard implementation for user Better experience
* Installation wizard video and blog Help Manual included
* Installation and knowledge base updated
* PHP and JS Source optimized
* Minor bug fixing in Block Editor

= 1.7.3 =
* Custom CSS and JS adding option under settings tab.
* Map direction UI re-designed and made responsive for various themes.
* If short code not found, will show a custom message in front end.
* Settings UI design changed for better user experience.
* Made responsive for cross-platform
* media_buttons_context deprecated issue resolving
* Review system modification, made standard
* Code re-organize with trait system
* Admin UI updated to more user friendly
* In case of shortcode not found shown a custom message only for logged in admin user

= 1.7.2 =
* Map Center position auto detection on drag-drop and re-centering by user.
* LIVE zoom updating and rendering once zoom level changed by user.

= 1.7.1 =
* HTML content support in Google Map InfoWindow
* Added select drop-down in WP Google Map widget instead of text box for ShortCode.
* Disable admin notice for language based google setup.

= 1.7.0 =
* Browser geolocation timeout related problem solved, youtube video updated.

= 1.6.9 =
* Domain SSl related issue fixing for non-ssl websites.

= 1.6.8 =
* Helpful video presentation has been added.

= 1.6.7 =
* Admin notices for google map language and regional area settings made conditional.

= 1.6.6 =
* PHP array related exception handled.

= 1.6.5 =
* Javascript exception handled in Map edit page

= 1.6.4 =
* Map language and Region customization option added.
* Form and field level security enhanced.
* Secured domain added for mail and verification process.
* Support contact mail issue fixed.

= 1.6.3 =
Exception handled for warning message, security enhanced, review giving option added.

= 1.6.2 =
Security feature updated and feedback resolving.

= 1.6.1 =
Shortcode related dynamic title class and id updated and bug fixing.

= 1.6.0 =
Address autocomplete bug fixing.

= 1.5.9 =
Map direction view option changed.

= 1.5.8 =
Create new Map UI changes.

= 1.5.7 =
Security patch updated.

= 1.5.6 =
Helpful video tutorial added.

= 1.5.5 =
Language realted changes and some minor changes in files.

= 1.5.4 =
Dynamic/Customized Marker icon option added, Code related optimization added.

= 1.5.3 =
New version released with payment option updated.

= 1.5.2 =
New version released with bug fixing

= 1.5.1 =
New version released with helpful resources and insitilization of street view.

= 1.5.0 =
New version released with new helpful video

= 1.4.9 =
* Map title on keyup effect added
* Map type wise map rendering live
* Infowindow live changing when updating
* Address related API issue fixing

= 1.4.8 =
* License key and api key updating problem server issue fixed.

= 1.4.7 =
* How to add Google Map in Gutenberg Wordpress editor.

= 1.4.6 =
* Removed update to pro once updated to pro version

= 1.4.5 =
* Plugin Settings option updated

= 1.4.4 =
* LIVE CHAT option added for users.

= 1.4.3 =
* Faq and contact page updated.

= 1.4.2 =
* Bug fixing, Added instant contact form to give best experience and getting suggestion from users.

= 1.4.1 =
* User help manual, FAQ and details description updated, also bug fixed.

= 1.4.0 =
* Settings option updated.

= 1.3.9 =
* Added pro version features and updated shortcode.

= 1.3.8 =
* Google API readme updated, language and donation button added.

= 1.3.7 =
* Google API realted update

= 1.3.6 =
* Google API realted update

= 1.3.5 =
* Google API realted update

= 1.3.4 =
* Direction From field default to empty, Readme file updated with Google Billing warning message.

= 1.3.3 =
* Spanish language files updated.

= 1.3.2 =
* Danish Language Translation support updated.

= 1.3.1 =
* Danish Language Translation support added.

= 1.3.0 =
* German, German (Formal) and Spanish (Spain) Language file updated.

= 1.2.9 =
* Examples button and Donation Button added.

= 1.2.8 =
* Tags updated in readme.txt file.

= 1.2.7 =
* Readme file updated.

= 1.2.6 =
* Translation enabled for some additional text.

= 1.2.5 =
* Installation process explained in details.

= 1.2.4 =
* CSS updated related to map search box

= 1.2.3 =
* Spanish Language support

= 1.2.2 =
* Italian Language Support

= 1.2.1 =
* Direction support Bug fixing

= 1.2.0 =
* Direction support with Google Map

= 1.1.7 =
* Look and Feel changes

= 1.1.6 =
* Added option for creating unlimited maps(the Previous limit was 10)

= 1.1.5 =
*  Widget title giving option added

= 1.1.4 =
*  Added option to disable/enable zoom on mouse scrolling

= 1.1.2, 1.1.3 =
*  Small bug fixes

= 1.1.1 =
*  Menu Position changed and readme.txt updated

= 1.1.0 =
*  Initial Translation support for English(en), Bengali(bn) and German(de)

= 1.0.9 =
*  https or SSl related problem fixing

= 1.0.8 =
*  Initial marker dragging related problem fixing
*  API key trailing blank space removed

= 1.0.7 =
*  Added helpful video both in description and admin panel

= 1.0.6 =
*  Custom map heading class adding option added
*  Map rendering related problem fixing
*  Custom status message showed

= 1.0.5 =
*  Added new helpful video with how to get Free API key

= 1.0.4 =
*  Once plugin activated, goes to plugin settings page directly.

= 1.0.3 =
*  Self API key adding option added


= 1.0.2 =
*  Bug fixes with adding helpful video embedding


= 1.0.1 =
*  Updated screenshots with the FAQ to make easier.


= 1.0.0 =
*  Initial version of WP Google Map Plugin.
