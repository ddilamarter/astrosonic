export class ThemeManager {
    constructor(onThemeChange) {
        this.onThemeChange = onThemeChange;
        this.settingsToggle = document.getElementById('settingsToggle');
        this.settingsModal = document.getElementById('settingsModal');
        this.themeBtns = document.querySelectorAll('.theme-btn');
        this.accentColor = '#00e5ff';
        
        this.init();
    }

    init() {
        if (this.settingsToggle) {
            this.settingsToggle.addEventListener('click', (e) => {
                e.stopPropagation();
                const isHidden = this.settingsModal.style.display === 'none' || this.settingsModal.style.display === '';
                this.settingsModal.style.display = isHidden ? 'block' : 'none';
            });
        }

        document.addEventListener('click', (e) => {
            if (this.settingsModal && !this.settingsModal.contains(e.target) && e.target !== this.settingsToggle) {
                this.settingsModal.style.display = 'none';
            }
        });

        this.themeBtns.forEach(btn => {
            btn.addEventListener('click', (e) => {
                const theme = e.target.getAttribute('data-theme');
                if (theme === 'default') {
                    document.body.removeAttribute('data-theme');
                } else {
                    document.body.setAttribute('data-theme', theme);
                }

                setTimeout(() => {
                    this.accentColor = getComputedStyle(document.body).getPropertyValue('--accent').trim();
                    if (this.onThemeChange) this.onThemeChange(this.accentColor);
                }, 10);

                if (this.settingsModal) this.settingsModal.style.display = 'none';
            });
        });

        this.accentColor = getComputedStyle(document.body).getPropertyValue('--accent').trim();
    }

    getAccentColor() {
        return this.accentColor;
    }
}