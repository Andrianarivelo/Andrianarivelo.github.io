// Each notebook stores all of its evidence in the article. The controls only
// change which part of the drawing and which caption are on the page.
for (const plate of document.querySelectorAll('.animal-plate, .research-trails')) {
  const group = plate.querySelector('.animal-controls');
  const buttons = [...group.querySelectorAll('button')];
  const notes = [...plate.querySelectorAll('.animal-result > *')];
  const select = index => {
    plate.dataset.frame = buttons[index].dataset.frame;
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', i === index));
    notes.forEach((note, i) => { note.hidden = i !== index; });
  };
  buttons.forEach((button, i) => button.addEventListener('click', () => select(i)));
  // Optional touch targets mirror the labelled buttons below the picture.
  for (const target of plate.querySelectorAll('svg [data-select]')) {
    target.addEventListener('click', () => select(Number(target.dataset.select)));
  }
  select(0);
  group.hidden = false;
}
