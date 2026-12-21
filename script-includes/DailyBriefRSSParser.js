var DailyBriefRSSParser = Class.create();
DailyBriefRSSParser.prototype = {
    initialize: function() {
        this.contentTable = 'x_snc_daily_brief_content';
    },

    /**
     * Fetch and parse RSS feed from ServiceNow Community
     * @param {string} feedType - 'blogs', 'developer', 'training'
     * @returns {array} Array of content objects
     */
    fetchCommunityRSS: function(feedType) {
        var endpoints = {
            'blogs': 'GetBlogs',
            'developer': 'GetDeveloperBlog',
            'training': 'GetTraining'
        };

        try {
            var request = new sn_ws.RESTMessageV2('x_snc_daily_brief.CommunityRSS', endpoints[feedType]);
            var response = request.execute();
            var httpStatus = response.getStatusCode();

            if (httpStatus == 200) {
                return this._parseRSSResponse(response.getBody(), feedType);
            } else {
                gs.error('DailyBrief: RSS fetch failed for ' + feedType + ' with status ' + httpStatus);
                return [];
            }
        } catch (ex) {
            gs.error('DailyBrief: Exception fetching RSS - ' + ex.message);
            return [];
        }
    },

    /**
     * Fetch YouTube RSS feed
     * @param {string} channelId - YouTube channel ID
     * @param {string} channelName - Friendly name for logging
     * @returns {array} Array of video content objects
     */
    fetchYouTubeRSS: function(channelId, channelName) {
        try {
            var request = new sn_ws.RESTMessageV2('x_snc_daily_brief.YouTubeRSS', 'GET');
            request.setStringParameterNoEscape('channel_id', channelId);
            var response = request.execute();

            if (response.getStatusCode() == 200) {
                return this._parseYouTubeRSS(response.getBody(), channelName);
            }
            return [];
        } catch (ex) {
            gs.error('DailyBrief: YouTube fetch failed - ' + ex.message);
            return [];
        }
    },

    /**
     * Parse RSS XML response using XMLDocument2
     * @param {string} xmlString - Raw XML response
     * @param {string} sourceType - Source category
     * @returns {array} Parsed content items
     */
    _parseRSSResponse: function(xmlString, sourceType) {
        var items = [];
        var xmlDoc = new XMLDocument2();
        xmlDoc.parseXML(xmlString);

        // RSS 2.0 format: /rss/channel/item
        var itemNodes = xmlDoc.getNode('//channel');
        if (!itemNodes) {
            gs.warn('DailyBrief: No channel node found in RSS');
            return items;
        }

        // Iterate through items
        for (var i = 1; i <= 20; i++) { // Limit to 20 items
            var itemNode = xmlDoc.getNode('//channel/item[' + i + ']');
            if (!itemNode) break;

            var title = xmlDoc.getNodeText('//channel/item[' + i + ']/title');
            var link = xmlDoc.getNodeText('//channel/item[' + i + ']/link');
            var description = xmlDoc.getNodeText('//channel/item[' + i + ']/description');
            var pubDate = xmlDoc.getNodeText('//channel/item[' + i + ']/pubDate');

            if (title && link) {
                items.push({
                    title: this._cleanText(title),
                    description: this._cleanText(description).substring(0, 500),
                    source_url: link,
                    source_type: 'Community',
                    source_category: this._mapSourceCategory(sourceType),
                    publish_date: this._parseRSSDate(pubDate),
                    content_hash: this._generateHash(link)
                });
            }
        }

        return items;
    },

    /**
     * Parse YouTube Atom feed
     */
    _parseYouTubeRSS: function(xmlString, channelName) {
        var items = [];
        var xmlDoc = new XMLDocument2();
        xmlDoc.parseXML(xmlString);

        // YouTube uses Atom format: /feed/entry
        for (var i = 1; i <= 10; i++) {
            var title = xmlDoc.getNodeText('//entry[' + i + ']/title');
            var videoId = xmlDoc.getNodeText('//entry[' + i + ']/yt:videoId');
            var published = xmlDoc.getNodeText('//entry[' + i + ']/published');
            var description = xmlDoc.getNodeText('//entry[' + i + ']/media:group/media:description');

            if (title && videoId) {
                var videoUrl = 'https://www.youtube.com/watch?v=' + videoId;
                items.push({
                    title: this._cleanText(title),
                    description: this._cleanText(description || '').substring(0, 500),
                    source_url: videoUrl,
                    source_type: 'YouTube',
                    source_category: this._mapYouTubeCategory(channelName),
                    publish_date: this._parseISODate(published),
                    content_hash: this._generateHash(videoUrl)
                });
            }
        }

        return items;
    },

    /**
     * Store content items, avoiding duplicates
     */
    storeContentItems: function(items) {
        var stored = 0;
        var cutoffDate = new GlideDateTime();
        cutoffDate.addDaysUTC(-1); // Only items from last 24 hours

        for (var i = 0; i < items.length; i++) {
            var item = items[i];

            // Check for duplicates using content_hash
            var existing = new GlideRecord(this.contentTable);
            existing.addQuery('content_hash', item.content_hash);
            existing.query();

            if (!existing.hasNext()) {
                // Check if within last 24 hours
                var itemDate = new GlideDateTime(item.publish_date);
                if (itemDate.compareTo(cutoffDate) >= 0) {
                    var gr = new GlideRecord(this.contentTable);
                    gr.initialize();
                    gr.title = item.title;
                    gr.description = item.description;
                    gr.source_url = item.source_url;
                    gr.source_type = item.source_type.toLowerCase();
                    gr.source_category = item.source_category.toLowerCase();
                    gr.publish_date = item.publish_date;
                    gr.content_hash = item.content_hash;
                    gr.fetched_date = new GlideDateTime();
                    gr.active = true;
                    gr.included_in_digest = false;
                    gr.insert();
                    stored++;
                }
            }
        }

        gs.info('DailyBrief: Stored ' + stored + ' new content items');
        return stored;
    },

    /**
     * Helper functions
     */
    _cleanText: function(text) {
        if (!text) return '';
        // Remove HTML tags and decode entities
        return text.replace(/<[^>]*>/g, '')
                   .replace(/&amp;/g, '&')
                   .replace(/&lt;/g, '<')
                   .replace(/&gt;/g, '>')
                   .replace(/&quot;/g, '"')
                   .replace(/&#39;/g, "'")
                   .trim();
    },

    _generateHash: function(text) {
        return new GlideChecksum(text).getMD5();
    },

    _parseRSSDate: function(dateStr) {
        // Parse RFC 2822 date format
        if (!dateStr) return new GlideDateTime();
        var gdt = new GlideDateTime();
        gdt.setDisplayValue(dateStr);
        return gdt;
    },

    _parseISODate: function(dateStr) {
        // Parse ISO 8601 date format
        if (!dateStr) return new GlideDateTime();
        var gdt = new GlideDateTime(dateStr);
        return gdt;
    },

    _mapSourceCategory: function(feedType) {
        var mapping = {
            'blogs': 'Community',
            'developer': 'Developer',
            'training': 'Training'
        };
        return mapping[feedType] || 'Community';
    },

    _mapYouTubeCategory: function(channelName) {
        var mapping = {
            'ServiceNow': 'Product',
            'ServiceNow Community': 'Community',
            'ServiceNow Docs': 'Documentation',
            'ServiceNow Dev Program': 'Developer'
        };
        return mapping[channelName] || 'Product';
    },

    type: 'DailyBriefRSSParser'
};
