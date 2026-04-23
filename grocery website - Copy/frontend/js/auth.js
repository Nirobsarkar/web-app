// auth.js - Authentication logic
function requireAuth() {
  const user = localStorage.getItem('tms_user');
  if (!user) {
    window.location.href = 'login.html';
    return null;
  }
  return JSON.parse(user);
}

function getUser() {
  const user = localStorage.getItem('tms_user');
  return user ? JSON.parse(user) : null;
}

function togglePwd() {
  const pwdInput = document.getElementById('password');
  if (pwdInput.type === 'password') {
    pwdInput.type = 'text';
  } else {
    pwdInput.type = 'password';
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const loginForm = document.getElementById('loginForm');
  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = document.getElementById('email').value;
      const password = document.getElementById('password').value;
      const alertBox = document.getElementById('loginAlert');
      const btnText = document.getElementById('loginBtnText');
      
      btnText.textContent = 'Signing in...';
      
      try {
        // STATIC LOGIN OVERRIDE (Bypass backend server)
        if (email === 'alex@travelms.com' && password === 'travel123') {
          const staticUser = {
            id: 1,
            name: "Alex Johnson",
            email: "alex@travelms.com",
            avatar: "AJ"
          };
          
          // Simulate slight network delay
          setTimeout(() => {
            localStorage.setItem('tms_user', JSON.stringify(staticUser));
            window.location.href = 'dashboard.html';
          }, 800);
          
        } else {
          alertBox.textContent = 'Invalid email or password';
          alertBox.classList.remove('hidden');
          btnText.textContent = 'Sign In';
        }
      } catch (err) {
        console.error(err);
        alertBox.textContent = 'Error connecting to server';
        alertBox.classList.remove('hidden');
        btnText.textContent = 'Sign In';
      }
    });
  }
});
