/* Contact form: fills in what we already know, then writes the email in the visitor's own mail app. Nothing is sent from here. */
(function () {
  'use strict';
  var f = document.getElementById('contact');
  if (!f) return;
  var q = new URLSearchParams(location.search), e = f.elements, when = document.getElementById('when'), ready = document.getElementById('ready');
  var known = [].some.call(e.topic.options, function (o) { return o.value === q.get('topic'); });
  if (known) e.topic.value = q.get('topic');
  if (q.get('site')) e.site.value = q.get('site').slice(0, 200);
  function toggle() { when.hidden = e.topic.value !== 'call'; }
  e.topic.addEventListener('change', toggle); toggle();

  f.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var topic = e.topic.options[e.topic.selectedIndex].text, lines = ['Hi,', '', 'I would like: ' + topic, 'Website: ' + e.site.value.trim()];
    if (e.store.value.trim()) lines.push('Walmart store: ' + e.store.value.trim());
    if (!when.hidden && e.when.value.trim()) lines.push('Good times for a call: ' + e.when.value.trim());
    if (e.message.value.trim()) lines.push('', e.message.value.trim());
    lines.push('', e.name.value.trim(), e.email.value.trim());
    var body = lines.join('\n');
    ready.hidden = false; ready.querySelector('pre').textContent = body;
    location.href = 'mailto:bisht@slybrick.com?subject=' + encodeURIComponent(topic + ': ' + e.site.value.trim()) + '&body=' + encodeURIComponent(body);
  });
  document.getElementById('copy').addEventListener('click', function () {
    var b = this;
    navigator.clipboard.writeText(ready.querySelector('pre').textContent).then(function () { b.textContent = 'Copied'; }, function () { b.textContent = 'Select the text and copy it'; });
  });
})();
