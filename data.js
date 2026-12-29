---
---
const notes = {
{% for note in site.notes %}
  {{ note.path | split: '/' | last | remove: '.md' | jsonify }}: {{ note.content | strip | jsonify }}{% unless forloop.last %},{% endunless %}
{% endfor %}
};
