// booking.js - Booking logic
const user = getUser();
if (!user) window.location.href = 'login.html';

document.addEventListener('DOMContentLoaded', () => {
  if (user) {
    document.getElementById('userName').textContent = user.name;
    document.getElementById('userAvatar').textContent = user.avatar || user.name.slice(0, 2).toUpperCase();
    loadRecentBookings();
  }

  const travelTypeSelect = document.getElementById('travelType');
  if (travelTypeSelect) {
    travelTypeSelect.addEventListener('change', updatePricePreview);
  }

  const paymentMethodSelect = document.getElementById('paymentMethod');
  const cardDetailsSection = document.getElementById('cardDetailsSection');
  if (paymentMethodSelect && cardDetailsSection) {
    paymentMethodSelect.addEventListener('change', (e) => {
      const isCard = e.target.value.includes('Card');
      cardDetailsSection.style.display = isCard ? 'flex' : 'none';
      const cardInputs = cardDetailsSection.querySelectorAll('input');
      cardInputs.forEach(input => input.required = isCard);
    });
  }

  const bookingForm = document.getElementById('bookingForm');
  if (bookingForm) {
    bookingForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      
      const source = document.getElementById('source').value;
      const destination = document.getElementById('destination').value;
      const date = document.getElementById('travelDate').value;
      const type = document.getElementById('travelType').value;
      const paymentMethod = document.getElementById('paymentMethod').value;
      
      const bookBtn = document.getElementById('bookBtn');
      const alertBox = document.getElementById('bookingAlert');
      
      bookBtn.textContent = 'Booking...';
      bookBtn.disabled = true;
      alertBox.classList.add('hidden');
      
      try {
        let isSuccess = false;
        let finalBooking = null;
        
        try {
          const res = await fetch('/api/bookings', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId: user.id, source, destination, date, type, paymentMethod })
          });
          const data = await res.json();
          if (data.success) { isSuccess = true; finalBooking = data.booking; }
        } catch(e) {
          // Fallback to local storage
          console.log('Backend not available, saving to local storage');
          const prices = { Flight: 5000, 'Express Train': 2000, Train: 1000, Bus: 500 };
          finalBooking = {
            id: 'BK' + String(Date.now()).slice(-6),
            userId: user.id, source, destination, date, type: type || 'Train', paymentMethod, status: 'Pending', price: prices[type] || 1200
          };
          const savedBookings = JSON.parse(localStorage.getItem('tms_bookings')) || [];
          savedBookings.push(finalBooking);
          localStorage.setItem('tms_bookings', JSON.stringify(savedBookings));
          isSuccess = true;
        }
        
        if (isSuccess) {
          document.getElementById('bookingForm').classList.add('hidden');
          document.getElementById('bookingSuccess').classList.remove('hidden');
          document.getElementById('successMsg').textContent = `Your trip from ${source} to ${destination} is confirmed. Booking ID: ${finalBooking.id}`;
          loadRecentBookings();
        } else {
          alertBox.textContent = 'Booking failed';
          alertBox.classList.remove('hidden');
        }
      } catch (err) {
        console.error(err);
        alertBox.textContent = 'Error connecting to server';
        alertBox.classList.remove('hidden');
      } finally {
        bookBtn.textContent = 'Confirm Booking';
        bookBtn.disabled = false;
      }
    });
  }
});

function updatePricePreview() {
  const type = document.getElementById('travelType').value;
  const priceDisplay = document.getElementById('estimatedPrice');
  
  if (!type) {
    priceDisplay.textContent = 'Select travel type';
    return;
  }
  
  const basePrices = {
    'Flight': '₹3000 - ₹8000',
    'Express Train': '₹1000 - ₹3000',
    'Train': '₹500 - ₹2000',
    'Bus': '₹300 - ₹1000'
  };
  
  priceDisplay.textContent = basePrices[type] || 'Calculated at checkout';
}

function fillRoute(source, destination) {
  document.getElementById('source').value = source;
  document.getElementById('destination').value = destination;
}

function resetForm() {
  document.getElementById('bookingForm').reset();
  document.getElementById('bookingForm').classList.remove('hidden');
  document.getElementById('bookingSuccess').classList.add('hidden');
  updatePricePreview();
}

async function loadRecentBookings() {
  try {
    let bookings = [];
    try {
      const res = await fetch(`/api/bookings/${user.id}`);
      const data = await res.json();
      if (data.success) bookings = data.bookings;
    } catch(e) {
      bookings = JSON.parse(localStorage.getItem('tms_bookings')) || [];
    }
    
    const tbody = document.getElementById('recentTableBody');
    bookings = bookings.slice(-5).reverse(); // Get last 5
    
    if (bookings.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" class="empty-state">No bookings yet.</td></tr>';
      return;
    }
    
    tbody.innerHTML = bookings.map(b => `
      <tr>
        <td><code>${b.id}</code></td>
        <td>${b.source} → ${b.destination}</td>
        <td>${b.date}</td>
        <td>${b.type}</td>
        <td>₹${b.price.toLocaleString()}</td>
        <td><span class="badge badge-${b.status.toLowerCase()}">${b.status}</span></td>
      </tr>
    `).join('');
    
  } catch (err) {
    console.error('Failed to load recent bookings', err);
  }
}
