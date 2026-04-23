// app.js - Common UI functions
document.addEventListener('DOMContentLoaded', () => {
  console.log('VoyageMS loaded');
  
  // Highlight active nav link
  const currentPath = window.location.pathname.split('/').pop();
  const navLinks = document.querySelectorAll('.sidebar-link, .nav-link');
  
  navLinks.forEach(link => {
    if (link.getAttribute('href') === currentPath) {
      link.classList.add('active');
    } else {
      link.classList.remove('active');
    }
  });
});
