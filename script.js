document.addEventListener('DOMContentLoaded', () => {
    // ---- STATE MANAGEMENT (LocalStorage) ----
    const getBooks = () => JSON.parse(localStorage.getItem('lms_books')) || [];
    const saveBooks = (books) => localStorage.setItem('lms_books', JSON.stringify(books));

    const getIssues = () => JSON.parse(localStorage.getItem('lms_issues')) || [];
    const saveIssues = (issues) => localStorage.setItem('lms_issues', JSON.stringify(issues));

    // ---- DOM ELEMENTS ----
    const navItems = document.querySelectorAll('.nav-item');
    const views = document.querySelectorAll('.view');
    const pageTitle = document.getElementById('page-title');

    // Stats
    const totalBooksEl = document.getElementById('stat-total-books');
    const issuedBooksEl = document.getElementById('stat-issued-books');
    const overdueBooksEl = document.getElementById('stat-overdue-books');
    const nearingDeadlineList = document.getElementById('nearing-deadline-list');

    // Sections & Forms
    const sectionAddBook = document.getElementById('add-book-section');
    const sectionIssueBook = document.getElementById('issue-book-section');
    
    // Buttons toggling forms
    const btnAddBook = document.getElementById('btn-add-book');
    const btnCancelAddBook = document.getElementById('btn-cancel-add-book');
    const btnCancelIssueBook = document.getElementById('btn-cancel-issue-book');
    const btnIssueBook = document.getElementById('btn-issue-book');

    // Forms
    const formAddBook = document.getElementById('add-book-form');
    const formIssueBook = document.getElementById('issue-book-form');

    // Tables
    const booksTableBody = document.getElementById('books-table-body');
    const issuedTableBody = document.getElementById('issued-table-body');
    const overdueTableBody = document.getElementById('overdue-table-body');

    // Modal
    const extendModal = document.getElementById('extend-modal');
    const btnCloseModal = document.getElementById('btn-close-modal');
    const btnConfirmExtend = document.getElementById('btn-confirm-extend');
    const extendDaysInput = document.getElementById('extend-days');
    const modalCurrentDeadline = document.getElementById('modal-current-deadline');
    let currentExtendIssueId = null;

    // ---- INITIALIZATION & NAVIGATION ----
    function init() {
        setupNavigation();
        setupEventListeners();
        renderAll();
    }

    function setupNavigation() {
        navItems.forEach(item => {
            item.addEventListener('click', (e) => {
                e.preventDefault();
                const targetId = item.getAttribute('data-target');
                
                navItems.forEach(nav => nav.classList.remove('active'));
                item.classList.add('active');
                pageTitle.textContent = item.querySelector('span').textContent;

                views.forEach(view => {
                    if(view.id === targetId) {
                        view.classList.remove('hidden');
                    } else {
                        view.classList.add('hidden');
                    }
                });
            });
        });
    }

    function setupEventListeners() {
        btnAddBook.addEventListener('click', () => {
            sectionAddBook.classList.remove('hidden');
            sectionAddBook.scrollIntoView({ behavior: 'smooth' });
        });

        btnCancelAddBook.addEventListener('click', () => {
            sectionAddBook.classList.add('hidden');
            formAddBook.reset();
        });

        btnIssueBook.addEventListener('click', () => {
            updateBookSelectOptions();
            sectionIssueBook.classList.remove('hidden');
            document.getElementById('issue-date').valueAsDate = new Date();
            sectionIssueBook.scrollIntoView({ behavior: 'smooth' });
        });

        btnCancelIssueBook.addEventListener('click', () => {
            sectionIssueBook.classList.add('hidden');
            formIssueBook.reset();
        });

        formAddBook.addEventListener('submit', handleAddBook);
        formIssueBook.addEventListener('submit', handleIssueBook);

        btnCloseModal.addEventListener('click', () => {
            extendModal.classList.add('hidden');
        });

        btnConfirmExtend.addEventListener('click', handleExtendDeadline);
    }

    // ---- RENDERERS ----
    function renderAll() {
        renderBooks();
        renderIssues();
        updateDashboard();
        updateBookSelectOptions();
    }

    function renderBooks() {
        const books = getBooks();
        booksTableBody.innerHTML = '';

        if (books.length === 0) {
            booksTableBody.innerHTML = `<tr><td colspan="5" class="empty-state">No books available. Add a new book to start.</td></tr>`;
            return;
        }

        books.forEach(book => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td><strong>#${book.id}</strong></td>
                <td>${book.title}</td>
                <td>${book.author}</td>
                <td><span class="badge ${book.quantity > 0 ? 'badge-primary' : 'badge-danger'}">${book.quantity}</span></td>
                <td>
                    <button class="btn btn-sm btn-danger" onclick="window.app.deleteBook('${book.id}')">
                        <i class="ph ph-trash"></i> Delete
                    </button>
                </td>
            `;
            booksTableBody.appendChild(tr);
        });
    }

    function renderIssues() {
        const issues = getIssues();
        const books = getBooks();
        const today = new Date();
        today.setHours(0,0,0,0);

        issuedTableBody.innerHTML = '';
        overdueTableBody.innerHTML = '';

        let activeCount = 0;
        let overdueCount = 0;

        // Reset lists logic
        const fragmentIssued = document.createDocumentFragment();
        const fragmentOverdue = document.createDocumentFragment();

        issues.forEach(issue => {
            if(issue.status === 'returned') return; // skip history if any

            const book = books.find(b => b.id === issue.bookId);
            const bookTitle = book ? book.title : 'Deleted Book';
            const deadline = new Date(issue.deadline);
            deadline.setHours(0,0,0,0);
            
            const diffTime = deadline - today;
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
            
            const isOverdue = diffDays < 0;

            const tr = document.createElement('tr');
            
            if(isOverdue) {
                overdueCount++;
                tr.innerHTML = `
                    <td>
                        <strong>${issue.studentName}</strong><br>
                        <small class="badge badge-warning">${issue.studentId}</small>
                    </td>
                    <td>${issue.studentPhone}</td>
                    <td>${bookTitle}</td>
                    <td>${deadline.toLocaleDateString()}</td>
                    <td><span class="badge badge-danger">${Math.abs(diffDays)} Days Late</span></td>
                    <td>
                        <div style="display:flex;gap:0.5rem">
                            <button class="btn btn-sm btn-success" onclick="window.app.returnBook('${issue.id}')">Return</button>
                            <button class="btn btn-sm btn-secondary" onclick="window.app.openExtendModal('${issue.id}')">Extend</button>
                        </div>
                    </td>
                `;
                fragmentOverdue.appendChild(tr);
            } else {
                activeCount++;
                const statusBadge = diffDays <= 3 ? `<span class="badge badge-warning">Due in ${diffDays}d</span>` : `<span class="badge badge-success">OK</span>`;
                tr.innerHTML = `
                    <td>
                        <strong>${issue.studentName}</strong><br>
                        <small style="color:var(--text-secondary)">${issue.studentId}</small>
                    </td>
                    <td>${bookTitle}</td>
                    <td>${new Date(issue.issueDate).toLocaleDateString()}</td>
                    <td>${deadline.toLocaleDateString()}</td>
                    <td>${statusBadge}</td>
                    <td>
                        <div style="display:flex;gap:0.5rem">
                            <button class="btn btn-sm btn-success" onclick="window.app.returnBook('${issue.id}')">Return</button>
                        </div>
                    </td>
                `;
                fragmentIssued.appendChild(tr);
            }
        });

        if(activeCount > 0) {
            issuedTableBody.appendChild(fragmentIssued);
        } else {
            issuedTableBody.innerHTML = `<tr><td colspan="6" class="empty-state">No active, on-time issues at the moment.</td></tr>`;
        }

        if(overdueCount > 0) {
            overdueTableBody.appendChild(fragmentOverdue);
        } else {
            overdueTableBody.innerHTML = `<tr><td colspan="6" class="empty-state">No overdue books. Excellent!</td></tr>`;
        }
    }

    function updateDashboard() {
        const books = getBooks();
        const issues = getIssues().filter(i => i.status !== 'returned');
        
        const totalBooks = books.reduce((sum, b) => sum + parseInt(b.quantity), 0);
        totalBooksEl.textContent = totalBooks;

        const totalIssued = issues.length;
        issuedBooksEl.textContent = totalIssued;

        const today = new Date();
        today.setHours(0,0,0,0);

        let overdueCount = 0;
        let nearingDeadlineIssues = [];

        issues.forEach(i => {
            const deadline = new Date(i.deadline);
            deadline.setHours(0,0,0,0);
            const diffDays = Math.ceil((deadline - today) / (1000 * 60 * 60 * 24));
            
            if(diffDays < 0) {
                overdueCount++;
            } else if (diffDays >= 0 && diffDays <= 5) {
                nearingDeadlineIssues.push({...i, diffDays, deadline});
            }
        });

        overdueBooksEl.textContent = overdueCount;

        // Render nearing deadlines
        nearingDeadlineList.innerHTML = '';
        if(nearingDeadlineIssues.length === 0) {
            nearingDeadlineList.innerHTML = `<li style="justify-content:center; color:var(--text-secondary)">No books nearing deadline.</li>`;
        } else {
            // Sort by days approaching
            nearingDeadlineIssues.sort((a,b) => a.diffDays - b.diffDays).forEach(i => {
                const book = books.find(b => b.id === i.bookId);
                const bookTitle = book ? book.title : 'Deleted Book';
                nearingDeadlineList.innerHTML += `
                    <li>
                        <div>
                            <strong>${bookTitle}</strong>
                            <div style="font-size:0.8rem; color:var(--text-secondary)">Borrowed by ${i.studentName}</div>
                        </div>
                        <span class="badge ${i.diffDays === 0 ? 'badge-danger' : 'badge-warning'}">
                            ${i.diffDays === 0 ? 'Due Today' : 'Due in ' + i.diffDays + ' days'}
                        </span>
                    </li>
                `;
            });
        }
    }

    function updateBookSelectOptions() {
        const books = getBooks();
        const select = document.getElementById('issue-book-select');
        select.innerHTML = '<option value="" disabled selected>Select a book</option>';
        
        books.forEach(b => {
            if(b.quantity > 0) {
                const option = document.createElement('option');
                option.value = b.id;
                option.textContent = `${b.title} (by ${b.author}) - ${b.quantity} available`;
                select.appendChild(option);
            }
        });
    }

    // ---- HANDLERS ----
    function handleAddBook(e) {
        e.preventDefault();
        const title = document.getElementById('book-title').value.trim();
        const author = document.getElementById('book-author').value.trim();
        const quantity = parseInt(document.getElementById('book-quantity').value, 10);

        const newBook = {
            id: 'B' + Date.now().toString().slice(-6),
            title,
            author,
            quantity
        };

        const books = getBooks();
        books.push(newBook);
        saveBooks(books);

        formAddBook.reset();
        sectionAddBook.classList.add('hidden');
        renderAll();
    }

    function handleIssueBook(e) {
        e.preventDefault();
        const bookId = document.getElementById('issue-book-select').value;
        const studentName = document.getElementById('student-name').value.trim();
        const studentId = document.getElementById('student-id').value.trim();
        const studentPhone = document.getElementById('student-phone').value.trim();
        const issueDateStr = document.getElementById('issue-date').value;

        if(!bookId) {
            alert("Please select a valid book.");
            return;
        }

        const issueDate = new Date(issueDateStr);
        // Default 30 days deadline
        const deadline = new Date(issueDate);
        deadline.setDate(deadline.getDate() + 30);

        const newIssue = {
            id: 'I' + Date.now().toString().slice(-6),
            bookId,
            studentName,
            studentId,
            studentPhone,
            issueDate: issueDate.toISOString(),
            deadline: deadline.toISOString(),
            status: 'active'
        };

        // Decrease quantity
        const books = getBooks();
        const bookIndex = books.findIndex(b => b.id === bookId);
        if(bookIndex > -1 && books[bookIndex].quantity > 0) {
            books[bookIndex].quantity -= 1;
            saveBooks(books);
            
            const issues = getIssues();
            issues.push(newIssue);
            saveIssues(issues);

            formIssueBook.reset();
            sectionIssueBook.classList.add('hidden');
            renderAll();
        } else {
            alert("Book is out of stock!");
        }
    }

    function handleExtendDeadline() {
        if(!currentExtendIssueId) return;
        const days = parseInt(extendDaysInput.value, 10);
        if(isNaN(days) || days <= 0) return;

        const issues = getIssues();
        const issue = issues.find(i => i.id === currentExtendIssueId);
        if(issue) {
            const currentDl = new Date(issue.deadline);
            currentDl.setDate(currentDl.getDate() + days);
            issue.deadline = currentDl.toISOString();
            saveIssues(issues);
            extendModal.classList.add('hidden');
            renderAll();
        }
    }

    // Expose global methods for inline HTML onclick attributes
    window.app = {
        deleteBook: (id) => {
            if(confirm("Are you sure you want to delete this book?")) {
                let books = getBooks();
                books = books.filter(b => b.id !== id);
                saveBooks(books);
                renderAll();
            }
        },
        returnBook: (issueId) => {
            if(confirm("Mark this book as returned?")) {
                let issues = getIssues();
                const issueIndex = issues.findIndex(i => i.id === issueId);
                
                if(issueIndex > -1) {
                    const bookId = issues[issueIndex].bookId;
                    issues[issueIndex].status = 'returned'; // We could remove it, but setting status keeps history if needed.
                    
                    // Actually, to keep UI clean, we can just remove it from active issues payload. Let's remove it completely for simplicity, or mark returned. Let's filter it out.
                    issues.splice(issueIndex, 1);
                    saveIssues(issues);

                    // Re-add to stock
                    let books = getBooks();
                    const book = books.find(b => b.id === bookId);
                    if(book) {
                        book.quantity += 1;
                        saveBooks(books);
                    }
                    renderAll();
                }
            }
        },
        openExtendModal: (issueId) => {
            currentExtendIssueId = issueId;
            const issues = getIssues();
            const issue = issues.find(i => i.id === issueId);
            if(issue) {
                modalCurrentDeadline.textContent = new Date(issue.deadline).toLocaleDateString();
                extendDaysInput.value = 7;
                extendModal.classList.remove('hidden');
            }
        }
    };

    // Run
    init();

});
