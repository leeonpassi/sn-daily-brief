(function runMailScript(current, template, email, email_action, event) {

    var today = new GlideDateTime();
    var dateFormat = new GlideDateTime(today);

    // Format: "Monday, January 15, 2024"
    var dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    var monthNames = ['January', 'February', 'March', 'April', 'May', 'June',
                      'July', 'August', 'September', 'October', 'November', 'December'];

    var gdt = new GlideDateTime();
    var localTime = gdt.getLocalTime();

    // Get date components
    var dateObj = new GlideDate();
    dateObj.setValue(localTime.getDate());

    var jsDate = new Date(gdt.getNumericValue());
    var dayOfWeek = dayNames[jsDate.getDay()];
    var month = monthNames[jsDate.getMonth()];
    var day = jsDate.getDate();
    var year = jsDate.getFullYear();

    var formattedDate = dayOfWeek + ', ' + month + ' ' + day + ', ' + year;

    template.print(formattedDate);

})(current, template, email, email_action, event);
