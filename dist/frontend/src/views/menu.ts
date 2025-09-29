// src/views/menu.ts
import { registerView, getViews } from './viewRegistry';


function renderMenu(container: HTMLElement) {
container.innerHTML = '';


const wrapper = document.createElement('section');
wrapper.style.height = '100%';
wrapper.style.display = 'flex';
wrapper.style.flexDirection = 'column';
wrapper.style.alignItems = 'center';
wrapper.style.justifyContent = 'center';
wrapper.style.gap = '1rem';
container.appendChild(wrapper);


getViews()
.filter((v) => v.name !== 'menu') // Hide the menu itself
.forEach((v) => {
const btn = document.createElement('button');
btn.textContent = v.label;
btn.style.padding = '0.75rem 2rem';
btn.style.fontSize = '1rem';
btn.style.cursor = 'pointer';
btn.style.border = '2px solid currentColor';
btn.style.borderRadius = '0.5rem';


btn.addEventListener('click', () => {
document.title = `App: ${v.label}`;
container.innerHTML = '';
v.render(container);
});


wrapper.appendChild(btn);
});
}


registerView({
    name: 'menu',
    label: 'Menu',
    description: 'Navigation menu of all available views',
    render: renderMenu,
});