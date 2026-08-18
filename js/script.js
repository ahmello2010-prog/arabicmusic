// ==========================================
// 📂 النصف الأول: السايدبار، جلب الـ JSON، ودوال توليد الكروت والتمدد
// ==========================================

let currentMuseum = "none";
let songsDatabase = [];

// كائنات محرك الـ Web Audio API للتحكم الصخري بالصوت
let audioCtx = null;
let currentSource = null;
let audioBuffers = {};
let currentActiveId = null;

let startTime = 0;
let pausedAt = 0;
let isPlaying = false;
let progressInterval = null;

// 🌟 إصلاح دالة التحكم التفاعلي بفتح وإغلاق القائمة الجانبية (Amazon Style Sidebar)
function toggleSidebar(isOpen) {
    const sidebar = document.getElementById("amazonSidebar");
    const overlay = document.getElementById("sidebarOverlay");

    if (sidebar && overlay) {
        if (isOpen) {
            sidebar.classList.add("open");
            overlay.classList.add("active");
            document.body.style.overflow = "hidden"; // منع سكرول الصفحة الخلفية عند فتح القائمة
        } else {
            sidebar.classList.remove("open");
            overlay.classList.remove("active");
            document.body.style.overflow = ""; // إعادة تفعيل السكرول عند الإغلاق
        }
    }
}

document.addEventListener("DOMContentLoaded", () => {
    const container = document.getElementById("songs-container");
    if (container) container.innerHTML = "";

    // جلب ملف الـ JSON الـ 63 أغنية
    fetch("songs.json")
        .then((response) => response.json())
        .then((data) => {
            songsDatabase = data;
            console.log("تم تحميل قاعدة بيانات الـ 63 أغنية بنجاح بالكلمات الحصرية والسايدبار النشط!");
        })
        .catch((error) => console.error("حدث خطأ أثناء جلب ملف الـ JSON:", error));
});

// دالة بناء وتوليد الكروت - تم إزالة كلاس active الافتراضي لتفعيل الأزرار بالضغط فقط
function displaySongs(songs) {
    const container = document.getElementById("songs-container");
    if (!container) return;
    container.innerHTML = "";

    if (songs.length === 0) {
        container.innerHTML = `<p style="grid-column: 1/-1; text-align: center; font-size: 1.2rem; padding: 40px; color:#888;">اذا لم تجد اغنيتك المفضلة قم بطلبها في صفحة التعليقات و الطلبات ...</p>`;
        return;
    }

    songs.forEach((song) => {
        const card = document.createElement("div");
        card.className = `song-card card-${song.artistKey}`;
        card.id = `card-${song.id}`;

        card.innerHTML = `
            <div class="album-wrapper">
                <img src="${song.albumImg}" alt="${song.title}" class="album-img">
            </div>
            <h3>${song.title}</h3>
            <span class="artist-badge">${song.artistName}</span>
            
            <!-- مشغل الـ Web Audio API الحر والسلس -->
            <div class="custom-voice-player" id="voice-box-${song.id}">
                <button class="play-pause-trigger" id="btn-${song.id}" onclick="handleVoiceControl(${song.id}, '${song.audioSrc}')">▶</button>
                <div class="progress-container">
                    <input type="range" class="seek-bar" id="seek-${song.id}" value="0" min="0" max="100" step="0.1"
                           oninput="updateTimeUI(${song.id})" 
                           onchange="jumpToTime(${song.id})">
                    <div class="time-box">
                        <span id="current-time-${song.id}">00:00</span>
                    </div>
                </div>
            </div>

            <!-- 🌟 الأزرار هنا أصبحت حيادية تماماً ولا يوجد زر نشط Active افتراضياً عند الدخول -->
            <div class="card-tabs-bar">
                <button class="tab-trigger" id="tab-story-${song.id}" onclick="switchCardContent(${song.id}, 'story')">الوصف</button>
                <button class="tab-trigger" id="tab-lyrics-${song.id}" onclick="switchCardContent(${song.id}, 'lyrics')">الكلمات</button>
            </div>
            
            <!-- الصندوق الممتد يبدأ فارغاً تماماً وينتظر كبسة المستخدم لتعبئته والامتداد -->
            <div class="expanded-content" id="content-box-${song.id}" style="white-space: pre-line;"></div>
        `;
        container.appendChild(card);
    });
}

// ==========================================
// 📂 النصف الثاني: التبديل الذكي المصلح، الـ Web Audio API، والمتاحف والبحث
// ==========================================

// 🌟 دالة التبديل المصلحة بالكامل لدعم ميزة الإغلاق والعودة للوضع الصغير عند الضغطة الثانية
function switchCardContent(songId, mode) {
    const song = songsDatabase.find((s) => s.id === songId);
    const contentBox = document.getElementById(`content-box-${songId}`);
    const storyTab = document.getElementById(`tab-story-${songId}`);
    const lyricsTab = document.getElementById(`tab-lyrics-${songId}`);
    const card = document.getElementById(`card-${songId}`);

    if (!song || !contentBox || !card) return;

    // 🛑 السحر الجديد: فحص ما إذا كان المستخدم يضغط على التبويب المفتوح حالياً والكارت ممتد بالفعل
    const isStoryActive = storyTab.classList.contains("active");
    const isLyricsActive = lyricsTab.classList.contains("active");

    if (card.classList.contains("expanded")) {
        if ((mode === "story" && isStoryActive) || (mode === "lyrics" && isLyricsActive)) {
            // الضغطة الثانية على نفس التبويب النشط المفتوح -> إغلاق الكارت ليعود صغيراً فوراً
            card.classList.remove("expanded");
            return; // الخروج من الدالة لإنهاء الإغلاق بنجاح
        }
    }

    // 🟢 الحالة الطبيعية: التبديل بين الشرح والكلمات أو فتح الكارت للمرة الأولى
    if (mode === "story") {
        storyTab.classList.add("active");
        lyricsTab.classList.remove("active");
        contentBox.innerText = song.story; // عرض نص الشرح مباشرة
    } else {
        lyricsTab.classList.add("active");
        storyTab.classList.remove("active");
        // عرض الكلمات المكتوبة في الـ JSON
        contentBox.innerText = song.lyrics ? song.lyrics : "جاري كتابة الكلمات لهذا العمل قريباً...";
    }

    // إجبار الكارت على الفتح الفوري والامتداد إذا لم يكن مفتوحاً بالفعل
    if (!card.classList.contains("expanded")) {
        card.classList.add("expanded");
    }
}

// محرك الـ Web Audio API الصخري المستقر
async function handleVoiceControl(songId, src) {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    const triggerBtn = document.getElementById(`btn-${songId}`);
    if (currentActiveId && currentActiveId !== songId) {
        stopCurrentAudio();
    }
    currentActiveId = songId;

    if (isPlaying) {
        isPlaying = false;
        if (triggerBtn) triggerBtn.innerText = "▶";
        if (currentSource) {
            currentSource.stop();
            currentSource = null;
        }
        pausedAt = audioCtx.currentTime - startTime + pausedAt;
        clearInterval(progressInterval);
    } else {
        if (triggerBtn) {
            // نقوم بإدخال عنصر الدائرة المتحركة داخل الزر
            triggerBtn.innerHTML = '<span class="loader-spinner"></span>';
        }

        try {
            if (!audioBuffers[src]) {
                const response = await fetch(src);
                const arrayBuffer = await response.arrayBuffer();
                audioBuffers[src] = await audioCtx.decodeAudioData(arrayBuffer);
            }
            playBuffer(audioBuffers[src], pausedAt);
            if (triggerBtn) triggerBtn.innerText = "⏸";
        } catch (err) {
            console.error("Audio buffer error:", err);
            if (triggerBtn) triggerBtn.innerText = "▶";
        }
    }
}

function playBuffer(buffer, offset) {
    if (currentSource) currentSource.stop();
    currentSource = audioCtx.createBufferSource();
    currentSource.buffer = buffer;
    currentSource.connect(audioCtx.destination);
    currentSource.start(0, offset);

    isPlaying = true;
    startTime = audioCtx.currentTime;

    clearInterval(progressInterval);
    progressInterval = setInterval(() => {
        const totalDuration = buffer.duration;
        const currentElapsed = audioCtx.currentTime - startTime + offset;
        const seekBar = document.getElementById(`seek-${currentActiveId}`);
        const currentTimeText = document.getElementById(`current-time-${currentActiveId}`);

        if (seekBar && currentTimeText && !seekBar.classList.contains("dragging")) {
            seekBar.value = (currentElapsed / totalDuration) * 100;
            let mins = Math.floor(currentElapsed / 60);
            let secs = Math.floor(currentElapsed % 60);
            currentTimeText.innerText = `${mins < 10 ? "0" + mins : mins}:${secs < 10 ? "0" + secs : secs}`;
        }
        if (currentElapsed >= totalDuration) {
            stopCurrentAudio();
        }
    }, 200);
}

function jumpToTime(songId) {
    const seekBar = document.getElementById(`seek-${songId}`);
    const activeSrc = songsDatabase.find((s) => s.id === songId)?.audioSrc;
    const buffer = audioBuffers[activeSrc];
    if (seekBar && buffer) {
        seekBar.classList.remove("dragging");
        const targetSeconds = (seekBar.value / 100) * buffer.duration;
        pausedAt = targetSeconds;
        startTime = audioCtx.currentTime;
        if (isPlaying) playBuffer(buffer, targetSeconds);
    }
}

function updateTimeUI(songId) {
    const seekBar = document.getElementById(`seek-${songId}`);
    const activeSrc = songsDatabase.find((s) => s.id === songId)?.audioSrc;
    const buffer = audioBuffers[activeSrc];
    const currentTimeText = document.getElementById(`current-time-${songId}`);
    if (seekBar && buffer && currentTimeText) {
        seekBar.classList.add("dragging");
        const estimatedTime = (seekBar.value / 100) * buffer.duration;
        let mins = Math.floor(estimatedTime / 60);
        let secs = Math.floor(estimatedTime % 60);
        currentTimeText.innerText = `${mins < 10 ? "0" + mins : mins}:${secs < 10 ? "0" + secs : secs}`;
    }
}

function stopCurrentAudio() {
    isPlaying = false;
    clearInterval(progressInterval);
    if (currentSource) {
        currentSource.stop();
        currentSource = null;
    }
    const oldBtn = document.getElementById(`btn-${currentActiveId}`);
    const oldSeek = document.getElementById(`seek-${currentActiveId}`);
    const oldTime = document.getElementById(`current-time-${currentActiveId}`);
    if (oldBtn) oldBtn.innerText = "▶";
    if (oldSeek) oldSeek.value = 0;
    if (oldTime) oldTime.innerText = "00:00";
    pausedAt = 0;
    currentActiveId = null;
}

function selectArtistFromTheater(artistKey) {
    const targetBtn = document.getElementById(`nav-btn-${artistKey}`);
    if (targetBtn) switchMuseum(artistKey, targetBtn);
}

function switchMuseum(museumKey, buttonElement) {
    const body = document.getElementById("site-body");
    const theaterStage = document.querySelector(".theater-stage");
    const searchSection = document.querySelector(".search-section");
    const songsGrid = document.getElementById("songs-container");

    if (currentMuseum === museumKey) {
        currentMuseum = "none";
        document.querySelectorAll(".museum-btn").forEach((btn) => btn.classList.remove("active"));
        if (body) body.className = "theme-default";
        if (theaterStage) {
            theaterStage.classList.remove("has-selection");
            document.querySelectorAll(".theater-card").forEach((card) => card.classList.remove("selected"));
        }
        if (searchSection) searchSection.classList.remove("visible");
        if (songsGrid) songsGrid.classList.remove("visible");
        stopCurrentAudio();
        return;
    }

    currentMuseum = museumKey;
    document.querySelectorAll(".museum-btn").forEach((btn) => btn.classList.remove("active"));
    if (buttonElement) buttonElement.classList.add("active");
    if (body) body.className = "theme-" + museumKey;

    if (theaterStage) {
        theaterStage.classList.add("has-selection");
        document.querySelectorAll(".theater-card").forEach((card) => card.classList.remove("selected"));
        const targetCard = document.querySelector(`.theater-card.card-${museumKey}`);
        if (targetCard) targetCard.classList.add("selected");
    }

    if (searchSection) searchSection.classList.add("visible");
    if (songsGrid) songsGrid.classList.add("visible");

    stopCurrentAudio();
    filterSongs();
}

// محرك البحث الفوري اللحظي بالاسم والشرح الفني
function filterSongs() {
    if (currentMuseum === "none") return;
    const keyword = document.getElementById("search-input").value.toLowerCase().trim();
    const filtered = songsDatabase.filter((song) => {
        const matchesMuseum = song.artistKey === currentMuseum;
        const matchesKeyword = song.title.toLowerCase().includes(keyword) || song.story.toLowerCase().includes(keyword);
        return matchesMuseum && matchesKeyword;
    });
    displaySongs(filtered);
}
