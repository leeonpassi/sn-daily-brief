var DailyBriefOrchestrator = Class.create();
DailyBriefOrchestrator.prototype = {
    initialize: function() {
        this.parser = new DailyBriefRSSParser();
        this.contentTable = 'x_snc_daily_brief_content';
        this.newsletterTable = 'x_snc_daily_brief_newsletter';
    },

    /**
     * Main orchestration - run daily
     */
    runDailyCollection: function() {
        if (gs.getProperty("x_snc_daily_brief.enabled", "false") !== "true") return false;
        gs.info('DailyBrief: Starting daily content collection');
        var totalItems = 0;

        // 1. Fetch Community RSS feeds
        var communityFeeds = ['blogs', 'developer', 'training'];
        for (var i = 0; i < communityFeeds.length; i++) {
            var items = this.parser.fetchCommunityRSS(communityFeeds[i]);
            totalItems += this.parser.storeContentItems(items);
        }

        // 2. Fetch YouTube channels
        var youtubeChannels = this._getYouTubeChannels();
        for (var j = 0; j < youtubeChannels.length; j++) {
            var channel = youtubeChannels[j];
            var videos = this.parser.fetchYouTubeRSS(channel.id, channel.name);
            totalItems += this.parser.storeContentItems(videos);
        }

        gs.info('DailyBrief: Collection complete. Total new items: ' + totalItems);
        return totalItems;
    },

    /**
     * Generate and send the daily newsletter
     */
    sendDailyNewsletter: function() {
        if (gs.getProperty("x_snc_daily_brief.enabled", "false") !== "true") return false;
        // Get unsent content from last 24 hours
        var content = this._getUnsentContent();

        if (content.length === 0) {
            gs.info('DailyBrief: No new content to send');
            return false;
        }

        // Group by category
        var grouped = this._groupByCategory(content);

        // Trigger the notification event
        var eventParm1 = JSON.stringify(grouped);
        var eventParm2 = content.map(function(c) { return c.sys_id; }).join(',');

        // Create newsletter archive record
        var newsletter = new GlideRecord(this.newsletterTable);
        newsletter.initialize();
        newsletter.send_date = new GlideDateTime();
        newsletter.status = 'Sending';
        var newsletterId = newsletter.insert();

        // Fire event to trigger notification
        gs.eventQueue('x_snc_daily_brief.send_newsletter', null, eventParm1, eventParm2);

        // Mark content as included
        this._markContentIncluded(content);

        gs.info('DailyBrief: Newsletter queued with ' + content.length + ' items');
        return true;
    },

    /**
     * Get YouTube channel configurations
     */
    _getYouTubeChannels: function() {
        // Read from system properties
        var channels = [];

        var mainChannel = gs.getProperty('x_snc_daily_brief.youtube.main_channel');
        if (mainChannel) {
            channels.push({ id: mainChannel, name: 'ServiceNow' });
        }

        var communityChannel = gs.getProperty('x_snc_daily_brief.youtube.community_channel');
        if (communityChannel) {
            channels.push({ id: communityChannel, name: 'ServiceNow Community' });
        }

        var docsChannel = gs.getProperty('x_snc_daily_brief.youtube.docs_channel');
        if (docsChannel) {
            channels.push({ id: docsChannel, name: 'ServiceNow Docs' });
        }

        var devChannel = gs.getProperty('x_snc_daily_brief.youtube.dev_channel');
        if (devChannel) {
            channels.push({ id: devChannel, name: 'ServiceNow Dev Program' });
        }

        // Fallback if no properties set
        if (channels.length === 0) {
            channels.push({ id: 'UCpBjaAFvcqeIaK_s6W4LqTw', name: 'ServiceNow' });
        }

        return channels;
    },

    /**
     * Get content not yet sent in a newsletter
     */
    _getUnsentContent: function() {
        var content = [];
        var gr = new GlideRecord(this.contentTable);
        gr.addQuery('included_in_digest', false);
        gr.addQuery('active', true);

        var yesterday = new GlideDateTime();
        yesterday.addDaysUTC(-1);
        gr.addQuery('publish_date', '>=', yesterday);

        gr.orderByDesc('publish_date');
        gr.setLimit(50); // Max items per newsletter
        gr.query();

        while (gr.next()) {
            content.push({
                sys_id: gr.getUniqueValue(),
                title: gr.getValue('title'),
                description: gr.getValue('description'),
                source_url: gr.getValue('source_url'),
                source_type: gr.getValue('source_type'),
                source_category: gr.getValue('source_category'),
                publish_date: gr.getValue('publish_date')
            });
        }

        return content;
    },

    /**
     * Group content by category for newsletter sections
     */
    _groupByCategory: function(content) {
        var grouped = {
            'Developer': [],
            'Training': [],
            'Product': [],
            'Community': [],
            'YouTube': []
        };

        for (var i = 0; i < content.length; i++) {
            var item = content[i];
            var category = item.source_type === 'YouTube' ? 'YouTube' : item.source_category;
            if (grouped[category]) {
                grouped[category].push(item);
            } else {
                grouped['Community'].push(item);
            }
        }

        return grouped;
    },

    /**
     * Mark content items as included in digest
     */
    _markContentIncluded: function(content) {
        for (var i = 0; i < content.length; i++) {
            var gr = new GlideRecord(this.contentTable);
            if (gr.get(content[i].sys_id)) {
                gr.included_in_digest = true;
                gr.update();
            }
        }
    },

    type: 'DailyBriefOrchestrator'
};
