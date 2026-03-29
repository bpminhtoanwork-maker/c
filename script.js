// --- DATA ---
let rooms = JSON.parse(localStorage.getItem('v4_rooms')) || Array.from({length: 10}, (_, i) => ({
    id: `R${i+1}`, status: 'empty', guestName: '', phone: '', checkInTime: null, checkOutTime: null
}));

let bookings = JSON.parse(localStorage.getItem('v4_bookings')) || [];

// --- UTILS ---
const save = () => {
    localStorage.setItem('v4_rooms', JSON.stringify(rooms));
    localStorage.setItem('v4_bookings', JSON.stringify(bookings));
};

const getTodayStr = () => new Date().toISOString().split('T')[0];

function calcNights(cin, cout) {
    const diff = new Date(cout) - new Date(cin);
    const nights = Math.ceil(diff / (1000 * 60 * 60 * 24));
    return nights > 0 ? nights : 1;
}

// Render danh sách chọn phòng R1-R10
const roomSelect = document.getElementById('bk-room-id');
rooms.forEach(r => {
    roomSelect.innerHTML += `<option value="${r.id}">Phòng ${r.id}</option>`;
});

// --- LOGIC CHỐNG TRÙNG PHÒNG & NGÀY ---
function isRoomAvailable(roomId, checkIn, checkOut) {
    const cin = new Date(checkIn);
    const cout = new Date(checkOut);

    // Kiểm tra trong danh sách Booking
    const isConflict = bookings.some(b => {
        if (b.roomId !== roomId) return false;
        const bIn = new Date(b.checkIn);
        const bOut = new Date(b.checkOut);
        // Logic: (Ngày vào mới nằm trong khoảng ngày đã đặt) HOẶC (Ngày ra mới nằm trong khoảng ngày đã đặt)
        return (cin < bOut && cout > bIn);
    });

    return !isConflict;
}

// --- QUẢN LÝ ĐẶT PHÒNG ---
function addBooking() {
    const name = document.getElementById('bk-name').value;
    const phone = document.getElementById('bk-phone').value;
    const roomId = document.getElementById('bk-room-id').value;
    const cin = document.getElementById('bk-in').value;
    const cout = document.getElementById('bk-out').value;
    const source = document.getElementById('bk-source').value;

    if(!name || !cin || !cout) return alert("Vui lòng nhập đủ thông tin!");
    if(new Date(cin) >= new Date(cout)) return alert("Ngày Check-out phải sau ngày Check-in!");

    // KIỂM TRA TRÙNG LỊCH
    if(!isRoomAvailable(roomId, cin, cout)) {
        alert(`CẢNH BÁO: Phòng ${roomId} đã có khách đặt trong khoảng thời gian này! Vui lòng chọn phòng khác hoặc ngày khác.`);
        return;
    }

    bookings.push({ name, phone, roomId, checkIn: cin, checkOut: cout, source });
    save();
    alert(`Đặt phòng ${roomId} thành công cho khách ${name}!`);
    switchTab('rooms');
}

// --- SƠ ĐỒ PHÒNG ---
function renderRooms() {
    const grid = document.getElementById('room-grid');
    const today = new Date(getTodayStr());
    grid.innerHTML = '';

    rooms.forEach(r => {
        // Tìm xem hôm nay có khách nào ở phòng này không
        const currentBooking = bookings.find(b => {
            const bIn = new Date(b.checkIn);
            const bOut = new Date(b.checkOut);
            return b.roomId === r.id && today >= bIn && today < bOut;
        });

        // Tìm khách sắp check-in hôm nay
        const nextIn = bookings.find(b => b.roomId === r.id && b.checkIn === getTodayStr());

        let statusText = "Sẵn sàng";
        let cardClass = "border-emerald-500 bg-white";
        let guestName = "---";
        let badge = "";

        if(currentBooking) {
            statusText = "Đang có khách";
            cardClass = "border-red-500 bg-red-50";
            guestName = currentBooking.name;
            if(currentBooking.checkOut === getTodayStr()) badge = `<span class="status-tag bg-orange-500 text-white">Check-out hôm nay</span>`;
        } else if(nextIn) {
            badge = `<span class="status-tag bg-indigo-600 text-white">Chờ Check-in</span>`;
        }

        grid.innerHTML += `
            <div onclick="manageRoom('${r.id}')" class="room-card border-t-8 p-4 shadow-sm cursor-pointer ${cardClass}">
                <div class="flex justify-between items-start mb-2">
                    <span class="text-2xl font-black">${r.id}</span>
                    ${badge}
                </div>
                <p class="text-[10px] uppercase font-bold text-slate-400">Trạng thái</p>
                <p class="font-bold text-slate-700 truncate">${guestName}</p>
                <p class="text-[10px] text-slate-400 mt-2 italic">${statusText}</p>
            </div>
        `;
    });
}

// --- BÁO CÁO & BIỂU ĐỒ ---
let sChart, oChart; // Biến lưu biểu đồ để tránh vẽ đè

function renderReports() {
    const tbody = document.getElementById('rpt-main-body');
    const monthVal = document.getElementById('rpt-month-filter').value;
    tbody.innerHTML = '';

    const filtered = bookings.filter(b => b.checkIn.startsWith(monthVal));

    // Thống kê nguồn khách cho biểu đồ
    const sourceData = { "Facebook": 0, "Zalo": 0, "Booking.com": 0, "Khách quen": 0 };
    let totalNights = 0;

    filtered.forEach(b => {
        const nights = calcNights(b.checkIn, b.checkOut);
        totalNights += nights;
        sourceData[b.source]++;

        tbody.innerHTML += `
            <tr>
                <td class="p-4 font-bold text-indigo-700">${b.name}</td>
                <td>${b.phone}</td>
                <td class="font-bold">${b.roomId}</td>
                <td class="text-xs">${b.checkIn} → ${b.checkOut}</td>
                <td class="font-bold text-center">${nights} đêm</td>
                <td><span class="bg-slate-100 px-2 py-1 rounded text-[10px]">${b.source}</span></td>
            </tr>
        `;
    });

    drawCharts(sourceData, filtered.length);
}

function drawCharts(sourceData, bookingCount) {
    if(sChart) sChart.destroy();
    if(oChart) oChart.destroy();

    // Biểu đồ nguồn khách
    sChart = new Chart(document.getElementById('sourceChart'), {
        type: 'doughnut',
        data: {
            labels: Object.keys(sourceData),
            datasets: [{
                data: Object.values(sourceData),
                backgroundColor: ['#6366f1', '#10b981', '#f59e0b', '#ef4444']
            }]
        },
        options: { maintainAspectRatio: false }
    });

    // Biểu đồ lấp đầy (Giả định tháng có 300 đêm tối đa cho 10 phòng)
    const occupancy = Math.min(100, (bookingCount * 3)); // Công thức demo
    oChart = new Chart(document.getElementById('occupancyChart'), {
        type: 'gauge', // Chart.js không có gauge mặc định, ta dùng Doughnut với cutout
        type: 'doughnut',
        data: {
            labels: ['Đã lấp', 'Trống'],
            datasets: [{
                data: [occupancy, 100 - occupancy],
                backgroundColor: ['#6366f1', '#e2e8f0'],
                circumference: 180,
                rotation: 270
            }]
        },
        options: { cutout: '80%', maintainAspectRatio: false }
    });
}

// --- KHỞI CHẠY ---
const filter = document.getElementById('rpt-month-filter');
for(let i=0; i<6; i++) {
    let d = new Date(); d.setMonth(d.getMonth() - i);
    let val = d.toISOString().substring(0, 7);
    filter.innerHTML += `<option value="${val}">Tháng ${d.getMonth()+1}/${d.getFullYear()}</option>`;
}

function switchTab(tab) {
    ['sec-booking', 'sec-rooms', 'sec-reports'].forEach(s => document.getElementById(s).classList.add('hidden'));
    ['btn-booking', 'btn-rooms', 'btn-reports'].forEach(b => document.getElementById(b).className = 'flex-1 py-4 text-center text-slate-500');
    document.getElementById(`sec-${tab}`).classList.remove('hidden');
    document.getElementById(`btn-${tab}`).className = 'flex-1 py-4 text-center tab-active';
    if(tab === 'rooms') renderRooms();
    if(tab === 'reports') renderReports();
}

setInterval(() => { document.getElementById('current-time').innerText = new Date().toLocaleString('vi-VN'); }, 1000);
switchTab('booking');