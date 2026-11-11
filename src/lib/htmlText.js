// Museum texts can contain a little HTML (<em>, <p>). We never put that HTML into the page:
// DOMParser reads it without running scripts or loading images, and we keep only the plain
// text of each paragraph. React then shows it as text, so nothing in it can run.
export function htmlToParagraphs(html) {
  if (!html) return []
  const doc = new DOMParser().parseFromString(html, 'text/html')
  doc.querySelectorAll('script, style, template').forEach((el) => el.remove())
  const blocks = [...doc.body.querySelectorAll('p, li')]
  const texts = (blocks.length ? blocks : [doc.body]).map((el) => el.textContent.replace(/\s+/g, ' ').trim())
  return texts.filter(Boolean)
}
