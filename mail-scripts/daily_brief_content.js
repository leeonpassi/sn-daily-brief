(function runMailScript(current, template, email, email_action, event) {

    var ids = String(event.parm1).split(',');
    var rows = [];
    var gr = new GlideRecord('x_snc_daily_brief_content');
    for (var k = 0; k < ids.length && k < 10; k++) {
        if (!/^[a-f0-9]{32}$/.test(ids[k]) || !gr.get(ids[k])) continue;
        var url = gr.getValue('source_url');
        if (!/^https:\/\/[a-z0-9.-]+(?:[/?#][^\s<>"']*)?$/i.test(url)) continue;
        rows.push({title: gr.getValue('title'), description: gr.getValue('description'),
            source_url: url, source_type: gr.getValue('source_type'), source_category: gr.getValue('source_category')});
    }
    var grouped = new DailyBriefOrchestrator()._groupByCategory(rows);

    var sections = [
        { key: 'Developer', title: '👨‍💻 Developer Updates', badge: 'badge-dev' },
        { key: 'Training', title: '🎓 Training & Certifications', badge: 'badge-training' },
        { key: 'Product', title: '🚀 Product News', badge: 'badge-product' },
        { key: 'YouTube', title: '📺 New Videos', badge: 'badge-youtube' },
        { key: 'Community', title: '💬 Community Highlights', badge: 'badge-community' }
    ];

    var hasContent = false;

    for (var i = 0; i < sections.length; i++) {
        var section = sections[i];
        var items = grouped[section.key];

        if (items && items.length > 0) {
            hasContent = true;
            template.print('<div class="section">');
            template.print('<div class="section-title">' + section.title + '</div>');

            for (var j = 0; j < items.length && j < 5; j++) {
                var item = items[j];
                template.print('<div class="content-item">');
                template.print('<h3><a href="' + GlideStringUtil.escapeHTML(item.source_url) + '">' + GlideStringUtil.escapeHTML(item.title) + '</a></h3>');

                if (item.description) {
                    var desc = item.description;
                    if (desc.length > 150) {
                        desc = desc.substring(0, 150) + '...';
                    }
                    template.print('<p>' + GlideStringUtil.escapeHTML(desc) + '</p>');
                }

                template.print('<div class="source">');
                template.print('<span class="badge ' + section.badge + '">' + section.key + '</span>');
                template.print('</div>');
                template.print('</div>');
            }

            template.print('</div>');
        }
    }

    // If no content in any section
    if (!hasContent) {
        template.print('<div class="section"><div class="no-content">');
        template.print('<p>📭 No new content available today.</p>');
        template.print('<p>Check back tomorrow for the latest ServiceNow updates!</p>');
        template.print('</div></div>');
    }

})(current, template, email, email_action, event);
