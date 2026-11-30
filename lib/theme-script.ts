// Inlined in <head> so the saved theme is applied before the first paint (no light→dark flash).
export const themeInitScript: string = `try{var t=localStorage.getItem('theme');if(!t)t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';if(t==='dark')document.documentElement.classList.add('dark')}catch(e){}`;
