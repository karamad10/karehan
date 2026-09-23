// Reference data for the seeded talent pool.
//
// The old seed cycled each attribute independently, which produced people who
// could not exist: a Saudi national with a high-school education working as a
// Frontend Engineer on OMR 12,000 a month, a PhD in Design employed as a
// Financial Analyst, and 122 candidates sharing one bio and 12 job titles.
// Everything here is grouped so that a person is generated as a whole —
// nationality picks the name, the city picks the currency, the role picks the
// skills, and the salary follows the seniority and the sector.

const CITIES = [
  // city, country, currency, weight (how common in the pool)
  ["Dubai", "United Arab Emirates", "AED", 22],
  ["Abu Dhabi", "United Arab Emirates", "AED", 10],
  ["Sharjah", "United Arab Emirates", "AED", 6],
  ["Ajman", "United Arab Emirates", "AED", 2],
  ["Al Ain", "United Arab Emirates", "AED", 2],
  ["Ras Al Khaimah", "United Arab Emirates", "AED", 2],
  ["Riyadh", "Saudi Arabia", "SAR", 14],
  ["Jeddah", "Saudi Arabia", "SAR", 7],
  ["Dammam", "Saudi Arabia", "SAR", 3],
  ["Al Khobar", "Saudi Arabia", "SAR", 2],
  ["Doha", "Qatar", "QAR", 9],
  ["Al Rayyan", "Qatar", "QAR", 2],
  ["Kuwait City", "Kuwait", "KWD", 6],
  ["Hawalli", "Kuwait", "KWD", 2],
  ["Manama", "Bahrain", "BHD", 5],
  ["Riffa", "Bahrain", "BHD", 1],
  ["Muscat", "Oman", "OMR", 5],
  ["Salalah", "Oman", "OMR", 1],
  ["Cairo", "Egypt", "EGP", 3],
  ["Amman", "Jordan", "JOD", 2],
];

// Monthly-salary conversion from an AED base. Without this the pool had entry
// level roles listed at OMR 12,000 (about USD 31,000 a month).
const FX = { AED: 1, SAR: 1.02, QAR: 0.99, KWD: 0.083, OMR: 0.105, BHD: 0.103, EGP: 13.3, JOD: 0.193 };
// Currencies whose unit is large enough that salaries are quoted in round tens.
const FINE_CURRENCIES = new Set(["KWD", "OMR", "BHD", "JOD"]);

const NATIONALITIES = [
  // name, weight, name-pool key, arabicSpeaking, gccCitizenOf (own_visa at home)
  ["Emirati", 3, "gulf", true, "United Arab Emirates"],
  ["Saudi", 5, "gulf", true, "Saudi Arabia"],
  ["Qatari", 2, "gulf", true, "Qatar"],
  ["Kuwaiti", 2, "gulf", true, "Kuwait"],
  ["Bahraini", 2, "gulf", true, "Bahrain"],
  ["Omani", 2, "gulf", true, "Oman"],
  ["Egyptian", 9, "levant", true, null],
  ["Jordanian", 6, "levant", true, null],
  ["Lebanese", 5, "levant", true, null],
  ["Syrian", 4, "levant", true, null],
  ["Palestinian", 3, "levant", true, null],
  ["Iraqi", 2, "levant", true, null],
  ["Sudanese", 2, "levant", true, null],
  ["Moroccan", 2, "maghreb", true, null],
  ["Tunisian", 2, "maghreb", true, null],
  ["Algerian", 1, "maghreb", true, null],
  ["Yemeni", 1, "levant", true, null],
  ["Indian", 14, "india", false, null],
  ["Pakistani", 8, "pakistan", false, null],
  ["Bangladeshi", 3, "pakistan", false, null],
  ["Sri Lankan", 2, "india", false, null],
  ["Nepali", 2, "india", false, null],
  ["Filipino", 9, "philippines", false, null],
  ["Indonesian", 2, "philippines", false, null],
  ["British", 4, "western", false, null],
  ["Irish", 1, "western", false, null],
  ["South African", 3, "western", false, null],
  ["American", 2, "western", false, null],
  ["Canadian", 2, "western", false, null],
  ["Australian", 1, "western", false, null],
  ["French", 2, "western", false, null],
  ["German", 1, "western", false, null],
  ["Spanish", 1, "western", false, null],
  ["Italian", 1, "western", false, null],
  ["Nigerian", 2, "africa", false, null],
  ["Kenyan", 2, "africa", false, null],
  ["Ghanaian", 1, "africa", false, null],
  ["Ethiopian", 1, "africa", false, null],
  ["Turkish", 2, "turkey", false, null],
  ["Russian", 1, "slavic", false, null],
  ["Ukrainian", 1, "slavic", false, null],
  ["Romanian", 1, "slavic", false, null],
  ["Chinese", 1, "eastasia", false, null],
  ["Korean", 1, "eastasia", false, null],
];

const NAMES = {
  gulf: {
    male: ["Khalid", "Sultan", "Abdulaziz", "Fahad", "Saif", "Rashid", "Hamad", "Majed", "Turki", "Saud", "Nasser", "Badr", "Mishal", "Faisal", "Talal", "Waleed", "Mansour", "Yazeed"],
    female: ["Sara", "Noura", "Latifa", "Hessa", "Shamma", "Maitha", "Reem", "Dana", "Munira", "Alya", "Fatima", "Aisha", "Wadha", "Lulwa", "Ghala", "Haya"],
    // Deliberately no ruling-family names (Al Maktoum, Al Sabah, Al Khalifa,
    // Al Thani): handing them to a seeded person reads as a real, identifiable
    // individual. Surnames are also country-specific — an Emirati is not
    // called Al Otaibi and a Saudi is not called Al Shamsi — so they are keyed
    // by nationality rather than pooled.
    last: ["Al Mansoori", "Al Suwaidi", "Al Shamsi", "Al Zaabi", "Al Nuaimi", "Al Marri"],
    lastBy: {
      Emirati: ["Al Mansoori", "Al Suwaidi", "Al Shamsi", "Al Zaabi", "Al Nuaimi", "Al Hammadi", "Al Ali", "Al Blooshi", "Al Raisi"],
      Saudi: ["Al Otaibi", "Al Qahtani", "Al Ghamdi", "Al Harbi", "Al Dosari", "Al Shehri", "Al Zahrani", "Al Mutairi", "Al Subaie"],
      Qatari: ["Al Kuwari", "Al Marri", "Al Emadi", "Al Mannai", "Al Sulaiti", "Al Naimi"],
      Kuwaiti: ["Al Ajmi", "Al Rashidi", "Al Enezi", "Al Mutairi", "Al Failakawi", "Al Shammari"],
      Bahraini: ["Al Dosari", "Al Mahmood", "Al Noaimi", "Al Sayed", "Buhazza", "Al Alawi"],
      Omani: ["Al Busaidi", "Al Balushi", "Al Rashdi", "Al Harthy", "Al Hinai", "Al Maskari"],
    },
  },
  levant: {
    male: ["Omar", "Yousef", "Karim", "Tariq", "Bilal", "Hassan", "Hussein", "Ahmad", "Mahmoud", "Ziad", "Rami", "Sami", "Amjad", "Firas", "Nabil", "Wael", "Ayman", "Marwan", "Bassel", "Hadi"],
    female: ["Layla", "Rana", "Hala", "Dima", "Maya", "Nour", "Salma", "Yara", "Lina", "Rasha", "Hind", "Farah", "Ruba", "Amira", "Zeina", "Maryam", "Dalia", "Sawsan"],
    last: ["Haddad", "Khoury", "Nasser", "Salloum", "Darwish", "Mansour", "Barakat", "Abdallah", "Zaid", "Saleh", "Shaheen", "Kassab", "Odeh", "Hamdan", "Rizk", "Sabbagh", "Ayoub", "Fares", "Jaber", "Hijazi"],
  },
  maghreb: {
    male: ["Youssef", "Mehdi", "Anas", "Amine", "Ilyas", "Othmane", "Reda", "Hicham", "Zakaria", "Ayoub"],
    female: ["Imane", "Salma", "Ghita", "Nada", "Meriem", "Sanaa", "Hajar", "Rim", "Kenza", "Asma"],
    last: ["Benali", "El Amrani", "Bouazza", "Cherkaoui", "Trabelsi", "Ben Youssef", "Zouari", "El Fassi", "Belkacem", "Haddadi"],
  },
  india: {
    male: ["Arjun", "Rohit", "Vikram", "Aditya", "Rahul", "Sanjay", "Karthik", "Praveen", "Anand", "Nikhil", "Suresh", "Deepak", "Manoj", "Ravi", "Ashwin", "Gaurav", "Vivek", "Siddharth"],
    female: ["Priya", "Ananya", "Divya", "Meera", "Kavita", "Sneha", "Pooja", "Nisha", "Anjali", "Shruti", "Reshma", "Lakshmi", "Neha", "Swathi", "Aarti", "Preeti"],
    last: ["Sharma", "Nair", "Menon", "Iyer", "Reddy", "Patel", "Desai", "Chopra", "Kulkarni", "Bhat", "Pillai", "Rao", "Malhotra", "Gupta", "Verma", "Joshi", "Fernandes", "D'Souza", "Kurian", "Thomas"],
  },
  pakistan: {
    male: ["Bilal", "Usman", "Hamza", "Faisal", "Imran", "Adnan", "Shahzad", "Asif", "Junaid", "Waqas", "Kamran", "Salman", "Zeeshan", "Tahir"],
    female: ["Ayesha", "Sana", "Hira", "Mehwish", "Fariha", "Nadia", "Sadia", "Rabia", "Zainab", "Komal", "Iqra", "Sumaira"],
    last: ["Khan", "Ahmed", "Malik", "Qureshi", "Siddiqui", "Raza", "Butt", "Farooq", "Chaudhry", "Rahman", "Hossain", "Islam", "Abbasi", "Shah"],
  },
  philippines: {
    male: ["Jomar", "Mark", "Christian", "Ryan", "Kevin", "Joshua", "Nathaniel", "Paolo", "Rommel", "Dennis", "Arnel", "Jerome", "Michael", "Carlo"],
    female: ["Maricel", "Jasmine", "Rowena", "Catherine", "Michelle", "Angelica", "Kristine", "Rhea", "Jessa", "Charmaine", "Leah", "Mariel", "Grace", "Joan"],
    last: ["Santos", "Reyes", "Cruz", "Bautista", "Garcia", "Mendoza", "Torres", "Ramos", "Villanueva", "Aquino", "Del Rosario", "Castillo", "Navarro", "Dela Cruz"],
  },
  western: {
    male: ["James", "Daniel", "Michael", "Thomas", "Liam", "Oliver", "Sean", "Lukas", "Pierre", "Marco", "Peter", "Andrew", "Craig", "Stephen"],
    female: ["Emma", "Sophie", "Claire", "Hannah", "Laura", "Megan", "Charlotte", "Anna", "Elise", "Isabelle", "Nicole", "Rachel", "Fiona", "Kate"],
    last: ["Whitfield", "O'Connor", "Van der Merwe", "Bennett", "Keller", "Moreau", "Rossi", "Fischer", "Blake", "Harrison", "Grant", "Botha", "Doyle", "Lindqvist", "Navarro", "Cole"],
  },
  africa: {
    male: ["Chidi", "Emeka", "Tunde", "Kwame", "Kofi", "Brian", "Dennis", "Samuel", "Abel", "Yonas"],
    female: ["Ngozi", "Amina", "Chiamaka", "Akosua", "Wanjiru", "Grace", "Esther", "Selam", "Mercy", "Lydia"],
    last: ["Okafor", "Adeyemi", "Mensah", "Owusu", "Mwangi", "Kamau", "Achieng", "Tesfaye", "Bekele", "Nwosu"],
  },
  turkey: {
    male: ["Emre", "Mert", "Can", "Burak", "Serkan", "Onur", "Kerem", "Ahmet"],
    female: ["Elif", "Zeynep", "Merve", "Ece", "Selin", "Aylin", "Derya", "Buse"],
    last: ["Yilmaz", "Demir", "Kaya", "Celik", "Sahin", "Arslan", "Dogan", "Aydin"],
  },
  slavic: {
    male: ["Dmitri", "Andrei", "Ivan", "Mihai", "Sergiy", "Pavel"],
    female: ["Olena", "Anastasia", "Irina", "Ioana", "Kateryna", "Natalia"],
    last: ["Petrov", "Ivanenko", "Popescu", "Kovalenko", "Sokolov", "Radu"],
  },
  eastasia: {
    male: ["Wei", "Jian", "Minjun", "Haoran", "Jisung"],
    female: ["Mei", "Yuting", "Jiwoo", "Xiaoyu", "Soyeon"],
    last: ["Chen", "Wang", "Li", "Kim", "Park", "Zhang"],
  },
};

const MOTHER_TONGUE = {
  Indian: ["Hindi", "Malayalam", "Tamil", "Telugu", "Marathi"],
  Pakistani: ["Urdu", "Punjabi"],
  Bangladeshi: ["Bengali"],
  "Sri Lankan": ["Sinhala", "Tamil"],
  Nepali: ["Nepali"],
  Filipino: ["Tagalog", "Cebuano"],
  Indonesian: ["Bahasa Indonesia"],
  Turkish: ["Turkish"],
  Russian: ["Russian"],
  Ukrainian: ["Ukrainian"],
  Romanian: ["Romanian"],
  Chinese: ["Mandarin"],
  Korean: ["Korean"],
  Nigerian: ["Yoruba", "Igbo"],
  Kenyan: ["Swahili"],
  Ghanaian: ["Twi"],
  Ethiopian: ["Amharic"],
  French: ["French"],
  German: ["German"],
  Spanish: ["Spanish"],
  Italian: ["Italian"],
  Moroccan: ["French"],
  Tunisian: ["French"],
  Algerian: ["French"],
  "South African": ["Afrikaans"],
};

// Citizens of these move and work freely across the bloc, so none of them ever
// "needs sponsorship" anywhere in it.
const GCC = new Set(["United Arab Emirates", "Saudi Arabia", "Qatar", "Kuwait", "Bahrain", "Oman"]);

// A sector bundles everything that has to agree about a person: what they are
// called, what they know, what they studied, what they earn and where they have
// worked. `pay` multiplies the seniority band.
const SECTORS = [
  {
    key: "technology", label: "Technology", pay: 1.15, weight: 16,
    roles: {
      entry: ["Junior Software Engineer", "QA Engineer", "IT Support Engineer", "Junior Data Analyst", "Associate Developer"],
      mid: ["Software Engineer", "Frontend Engineer", "Backend Engineer", "Mobile Developer", "Data Analyst", "DevOps Engineer", "Systems Administrator", "Cybersecurity Analyst"],
      senior: ["Senior Software Engineer", "Senior Full Stack Engineer", "Lead Mobile Developer", "Data Engineer", "Cloud Architect", "Engineering Manager", "Machine Learning Engineer"],
      executive: ["Head of Engineering", "Chief Technology Officer", "Director of Technology", "VP of Engineering"],
    },
    skills: ["JavaScript", "TypeScript", "React", "Node.js", "Python", "SQL", "PostgreSQL", "AWS", "Docker", "DevOps", "Java", "C#", "PHP", "React Native", "iOS", "Android", "Microsoft Azure", "Machine Learning", "Cybersecurity", "Data Analysis"],
    fields: ["Computer Science", "Software Engineering", "Information Technology", "Computer Engineering", "Information Systems"],
    companies: ["Careem", "Talabat", "Property Finder", "Noon", "Bayut", "Emirates NBD Digital", "STC Solutions", "Tabby", "Sary", "Anghami", "Mashreq Neo", "du Digital", "Jahez Tech", "Alef Education"],
    certs: ["AWS Certified Solutions Architect", "Certified Kubernetes Administrator", "Microsoft Azure Fundamentals", "CCNA", "CISSP", "Certified Scrum Master"],
  },
  {
    key: "design", label: "Design & Creative", pay: 1.0, weight: 7,
    roles: {
      entry: ["Junior Graphic Designer", "Junior UI Designer", "Design Intern", "Production Artist"],
      mid: ["Product Designer", "UI/UX Designer", "Graphic Designer", "Motion Designer", "UX Researcher", "Brand Designer"],
      senior: ["Senior Product Designer", "Design Lead", "Senior UX Researcher", "Art Director", "Design Systems Lead"],
      executive: ["Head of Design", "Creative Director"],
    },
    skills: ["Figma", "UI/UX Design", "User Research", "Prototyping", "Design Systems", "Graphic Design", "Motion Design", "Usability Testing", "Arabic Typography", "Mobile Design", "Adobe Creative Suite", "Brand Identity"],
    fields: ["Graphic Design", "Visual Communication", "Interaction Design", "Fine Arts", "Multimedia Design"],
    companies: ["Rasm Studio", "Leo Burnett MENA", "TBWA\\RAAD", "Memac Ogilvy", "Fortune Promoseven", "Wunderman Thompson MEA", "Chalhoub Group", "Majid Al Futtaim Design", "Tarmeez", "Mamo Pay"],
    certs: ["Nielsen Norman UX Certification", "Adobe Certified Professional", "Google UX Design Certificate"],
  },
  {
    key: "healthcare", label: "Healthcare", pay: 1.0, weight: 9,
    roles: {
      entry: ["Staff Nurse", "Medical Records Officer", "Pharmacy Assistant", "Lab Assistant"],
      mid: ["Registered Nurse", "Pharmacist", "Laboratory Technician", "Radiographer", "Physiotherapist", "Dental Hygienist"],
      senior: ["Charge Nurse", "Senior Pharmacist", "Clinical Specialist", "Nurse Manager", "Dentist", "General Practitioner"],
      executive: ["Director of Nursing", "Chief Medical Officer", "Hospital Operations Director"],
    },
    skills: ["Patient Care", "Clinical Documentation", "Infection Control", "Medication Management", "Emergency Response", "Phlebotomy", "Medical Coding", "BLS", "Electronic Health Records", "Triage"],
    fields: ["Nursing", "Pharmacy", "Medicine", "Medical Laboratory Science", "Physiotherapy", "Radiology"],
    companies: ["Cleveland Clinic Abu Dhabi", "Mediclinic Middle East", "NMC Healthcare", "Aster DM Healthcare", "King Faisal Specialist Hospital", "Hamad Medical Corporation", "Saudi German Hospital", "Burjeel Holdings", "Thumbay Group"],
    certs: ["DHA Licence", "HAAD/DOH Licence", "MOH Licence", "SCFHS Registration", "BLS Provider", "ACLS Provider"],
  },
  {
    key: "finance", label: "Finance & Accounting", pay: 1.1, weight: 10,
    roles: {
      entry: ["Accounts Assistant", "Junior Accountant", "Accounts Payable Clerk", "Junior Financial Analyst"],
      mid: ["Accountant", "Financial Analyst", "Internal Auditor", "Credit Analyst", "Treasury Analyst", "Payroll Accountant"],
      senior: ["Senior Financial Analyst", "Finance Manager", "Audit Manager", "Group Accountant", "Tax Manager"],
      executive: ["Finance Director", "Chief Financial Officer", "Head of Internal Audit"],
    },
    skills: ["Accounting", "Excel", "Financial Modelling", "IFRS", "Budgeting", "Forecasting", "SAP", "Oracle Financials", "VAT Compliance", "Audit", "Finance", "Data Analysis"],
    fields: ["Accounting", "Finance", "Economics", "Business Administration", "Commerce"],
    companies: ["Emirates NBD", "First Abu Dhabi Bank", "PwC Middle East", "KPMG Lower Gulf", "Deloitte ME", "EY MENA", "Qatar National Bank", "Riyad Bank", "Al Rajhi Bank", "Majid Al Futtaim", "Almarai"],
    certs: ["ACCA", "CPA", "CFA Level II", "CMA", "CIA"],
  },
  {
    key: "sales", label: "Sales & Marketing", pay: 1.0, weight: 11,
    roles: {
      entry: ["Sales Representative", "Marketing Assistant", "Telesales Executive", "Junior Account Executive"],
      mid: ["Sales Executive", "Account Manager", "Digital Marketing Specialist", "SEO Specialist", "Social Media Manager", "Business Development Executive", "Content Marketing Specialist"],
      senior: ["Senior Account Manager", "Business Development Manager", "Marketing Manager", "Brand Manager", "Regional Sales Manager"],
      executive: ["Head of Sales", "Chief Marketing Officer", "Commercial Director"],
    },
    skills: ["Sales", "Digital Marketing", "SEO", "Content Writing", "Salesforce", "HubSpot", "Google Analytics", "Negotiation", "Account Management", "Lead Generation", "Communication", "Market Research"],
    fields: ["Marketing", "Business Administration", "Communications", "International Business", "Media Studies"],
    companies: ["Unilever MENA", "PepsiCo Middle East", "Nestlé Middle East", "Jumeirah Group", "Emaar", "Damac Properties", "Landmark Group", "Alshaya Group", "Savola", "Etisalat"],
    certs: ["Google Ads Certification", "HubSpot Inbound Marketing", "Meta Blueprint", "Salesforce Administrator"],
  },
  {
    key: "hospitality", label: "Hospitality & Tourism", pay: 0.8, weight: 8,
    roles: {
      entry: ["Waiter", "Front Desk Agent", "Commis Chef", "Housekeeping Attendant", "Guest Service Agent"],
      mid: ["Guest Relations Officer", "Chef de Partie", "Food & Beverage Supervisor", "Reservations Supervisor", "Events Coordinator", "Housekeeping Supervisor"],
      senior: ["Front Office Manager", "Executive Chef", "Food & Beverage Manager", "Banquet Manager", "Revenue Manager"],
      executive: ["Hotel General Manager", "Director of Operations", "Cluster Director of F&B"],
    },
    skills: ["Customer Service", "Opera PMS", "Food Safety (HACCP)", "Team Leadership", "Upselling", "Event Management", "Micros POS", "Housekeeping Operations", "Menu Planning", "Communication"],
    fields: ["Hospitality Management", "Tourism Management", "Culinary Arts", "Hotel Administration"],
    companies: ["Jumeirah Group", "Rotana Hotels", "Marriott International", "Accor Middle East", "Four Seasons", "Kempinski", "Atlantis The Palm", "Emaar Hospitality", "Radisson Hotel Group"],
    certs: ["HACCP Level 3", "Person In Charge (PIC)", "Opera PMS Certification"],
  },
  {
    key: "construction", label: "Engineering & Construction", pay: 1.05, weight: 11,
    roles: {
      entry: ["Graduate Civil Engineer", "Junior Draughtsman", "Site Supervisor", "Assistant Quantity Surveyor"],
      mid: ["Civil Engineer", "Site Engineer", "MEP Engineer", "Quantity Surveyor", "Mechanical Engineer", "Electrical Engineer", "HSE Officer", "Architect"],
      senior: ["Senior Civil Engineer", "Project Manager", "Construction Manager", "Senior Quantity Surveyor", "Lead MEP Engineer", "HSE Manager"],
      executive: ["Projects Director", "Head of Engineering", "Country Manager"],
    },
    skills: ["AutoCAD", "Revit", "Primavera P6", "Project Management", "Quantity Surveying", "Structural Design", "HSE Compliance", "BIM", "Contract Administration", "Site Supervision"],
    fields: ["Civil Engineering", "Mechanical Engineering", "Electrical Engineering", "Architecture", "Quantity Surveying", "Construction Management"],
    companies: ["Arabtec", "ALEC Engineering", "Khansaheb", "Parsons", "AECOM Middle East", "Dar Al-Handasah", "Saudi Binladin Group", "Al Habtoor Engineering", "Six Construct", "WSP Middle East"],
    certs: ["PMP", "NEBOSH IGC", "IOSH Managing Safely", "Chartered Engineer (CEng)", "LEED Green Associate"],
  },
  {
    key: "logistics", label: "Logistics & Supply Chain", pay: 0.9, weight: 8,
    roles: {
      entry: ["Warehouse Assistant", "Documentation Clerk", "Delivery Coordinator", "Inventory Clerk"],
      mid: ["Supply Chain Coordinator", "Warehouse Supervisor", "Procurement Officer", "Customs Clearance Officer", "Logistics Coordinator", "Fleet Supervisor"],
      senior: ["Logistics Manager", "Supply Chain Manager", "Procurement Manager", "Warehouse Operations Manager"],
      executive: ["Head of Supply Chain", "Operations Director"],
    },
    skills: ["Logistics", "Supply Chain Planning", "SAP MM", "Inventory Management", "Procurement", "Customs Documentation", "Warehouse Management", "Freight Forwarding", "Operations", "Excel"],
    fields: ["Supply Chain Management", "Logistics", "Business Administration", "Industrial Engineering"],
    companies: ["DP World", "Aramex", "Agility Logistics", "DHL Middle East", "Almajdouie Logistics", "GWC Qatar", "RSA Global", "Emirates Post", "Kuehne+Nagel MEA"],
    certs: ["CIPS Level 4", "APICS CSCP", "Certified Supply Chain Professional"],
  },
  {
    key: "hr", label: "HR & Administration", pay: 0.95, weight: 7,
    roles: {
      entry: ["HR Assistant", "Receptionist", "Administrative Assistant", "Recruitment Coordinator"],
      mid: ["HR Generalist", "Talent Acquisition Specialist", "Payroll Officer", "Executive Assistant", "Office Manager", "HR Officer"],
      senior: ["HR Manager", "Talent Acquisition Manager", "Compensation & Benefits Manager", "HR Business Partner"],
      executive: ["Head of Human Resources", "Chief People Officer"],
    },
    skills: ["Recruiting", "HR", "Employee Relations", "Payroll", "Onboarding", "SAP SuccessFactors", "UAE Labour Law", "Performance Management", "Communication", "Leadership"],
    fields: ["Human Resource Management", "Business Administration", "Psychology", "Organisational Development"],
    companies: ["Chalhoub Group", "Majid Al Futtaim", "Alshaya Group", "Emirates Group", "Qatar Airways", "Saudi Aramco", "Mubadala", "Landmark Group"],
    certs: ["CIPD Level 5", "SHRM-CP", "PHRi", "aPHRi"],
  },
  {
    key: "education", label: "Education", pay: 0.85, weight: 5,
    roles: {
      entry: ["Teaching Assistant", "Nursery Teacher", "Learning Support Assistant"],
      mid: ["Primary Teacher", "Mathematics Teacher", "English Teacher", "Science Teacher", "Academic Coordinator"],
      senior: ["Head of Department", "Lecturer", "Curriculum Lead", "Deputy Head Teacher"],
      executive: ["School Principal", "Director of Education"],
    },
    skills: ["Curriculum Development", "Classroom Management", "Lesson Planning", "Student Assessment", "IB Curriculum", "British Curriculum", "Educational Technology", "Communication"],
    fields: ["Education", "English Literature", "Mathematics", "Early Childhood Education", "Educational Leadership"],
    companies: ["GEMS Education", "Taaleem", "Aldar Education", "Repton School", "Dubai British School", "Misk Schools", "Qatar Foundation Schools"],
    certs: ["PGCE", "QTS", "IB Educator Certificate", "TEFL/TESOL"],
  },
  {
    key: "retail", label: "Retail", pay: 0.8, weight: 4,
    roles: {
      entry: ["Sales Associate", "Cashier", "Stock Assistant"],
      mid: ["Retail Supervisor", "Visual Merchandiser", "Assistant Store Manager", "Category Assistant"],
      senior: ["Store Manager", "Area Manager", "Category Buyer"],
      executive: ["Retail Operations Director", "Head of Merchandising"],
    },
    skills: ["Customer Service", "Visual Merchandising", "Stock Control", "POS Systems", "Sales", "Team Leadership", "Loss Prevention"],
    fields: ["Business Administration", "Retail Management", "Marketing", "Fashion Merchandising"],
    companies: ["Landmark Group", "Alshaya Group", "Chalhoub Group", "Apparel Group", "Lulu Group", "Carrefour UAE", "Panda Retail"],
    certs: ["Retail Management Certificate", "Visual Merchandising Diploma"],
  },
  {
    key: "legal", label: "Legal & Compliance", pay: 1.2, weight: 3,
    roles: {
      entry: ["Legal Assistant", "Junior Paralegal", "Compliance Analyst"],
      mid: ["Paralegal", "Legal Counsel", "Compliance Officer", "Contracts Administrator"],
      senior: ["Senior Legal Counsel", "Compliance Manager", "Head of Contracts"],
      executive: ["General Counsel", "Chief Compliance Officer"],
    },
    skills: ["Contract Law", "Corporate Governance", "AML/KYC", "Regulatory Compliance", "Legal Research", "Drafting", "Dispute Resolution", "UAE Commercial Law"],
    fields: ["Law", "Legal Studies", "International Law", "Business Law"],
    companies: ["Al Tamimi & Company", "Clyde & Co MEA", "Baker McKenzie Habib Al Mulla", "Emirates NBD Legal", "Mubadala Legal", "Qatar Financial Centre"],
    certs: ["ICA Diploma in AML", "Certified Compliance Professional", "Bar Admission"],
  },
  {
    key: "energy", label: "Energy & Industrial", pay: 1.2, weight: 6,
    roles: {
      entry: ["Graduate Process Engineer", "Field Technician", "Junior Instrumentation Engineer"],
      mid: ["Process Engineer", "Mechanical Engineer", "Instrumentation Engineer", "Maintenance Engineer", "Production Engineer"],
      senior: ["Senior Process Engineer", "Operations Superintendent", "Reliability Manager", "Plant Manager"],
      executive: ["Head of Operations", "Technical Director"],
    },
    skills: ["Process Safety", "HAZOP", "Preventive Maintenance", "SCADA", "Piping Design", "Root Cause Analysis", "ISO 9001", "Reliability Engineering", "Commissioning"],
    fields: ["Chemical Engineering", "Petroleum Engineering", "Mechanical Engineering", "Industrial Engineering"],
    companies: ["ADNOC", "Saudi Aramco", "QatarEnergy", "Petroleum Development Oman", "KNPC", "Borouge", "SABIC", "EGA", "Ma'aden"],
    certs: ["NEBOSH IGC", "API 510", "Six Sigma Green Belt", "PMP"],
  },
  {
    key: "media", label: "Media & Content", pay: 0.9, weight: 3,
    roles: {
      entry: ["Junior Video Editor", "Content Assistant", "Junior Copywriter"],
      mid: ["Video Editor", "Copywriter", "Social Media Specialist", "Photographer", "Content Producer"],
      senior: ["Senior Producer", "Content Lead", "Head of Content"],
      executive: ["Editorial Director", "Head of Studio"],
    },
    skills: ["Adobe Premiere Pro", "After Effects", "Copywriting", "Content Writing", "Photography", "Storyboarding", "Social Media Strategy", "Arabic Copywriting"],
    fields: ["Media Studies", "Journalism", "Film Production", "Communications"],
    companies: ["MBC Group", "Abu Dhabi Media", "Rotana Media", "Vice Arabia", "Anghami Studios", "Al Jazeera Digital"],
    certs: ["Adobe Certified Professional", "Google Digital Garage"],
  },
];

const UNIVERSITIES = {
  gulf: ["United Arab Emirates University", "King Saud University", "Qatar University", "Kuwait University", "Sultan Qaboos University", "University of Bahrain", "American University of Sharjah", "King Fahd University of Petroleum and Minerals"],
  levant: ["Cairo University", "Ain Shams University", "University of Jordan", "American University of Beirut", "Damascus University", "Alexandria University", "Jordan University of Science and Technology", "Birzeit University", "University of Khartoum"],
  maghreb: ["Mohammed V University", "University of Tunis El Manar", "Al Akhawayn University", "University of Algiers"],
  india: ["University of Mumbai", "Anna University", "University of Delhi", "Manipal Academy of Higher Education", "Osmania University", "University of Kerala", "University of Colombo", "Tribhuvan University", "VIT University"],
  pakistan: ["University of Karachi", "NUST Islamabad", "Punjab University", "COMSATS University", "University of Dhaka", "BUET"],
  philippines: ["University of the Philippines", "De La Salle University", "Ateneo de Manila University", "Mapúa University", "University of Santo Tomas", "Universitas Indonesia"],
  western: ["University of Manchester", "University College Dublin", "University of Cape Town", "University of Toronto", "Arizona State University", "Université de Lyon", "Technische Universität München", "Università di Bologna", "University of Melbourne"],
  africa: ["University of Lagos", "University of Nairobi", "University of Ghana", "Addis Ababa University", "Kenyatta University"],
  turkey: ["Boğaziçi University", "Middle East Technical University", "Istanbul Technical University"],
  slavic: ["Moscow State University", "Kyiv Polytechnic Institute", "University of Bucharest"],
  eastasia: ["Tsinghua University", "Fudan University", "Seoul National University", "Yonsei University"],
};

const DEGREE_BY_LEVEL = {
  high_school: "High School Certificate",
  diploma: "Diploma",
  bachelors: "Bachelor of Science",
  masters: "Master of Science",
  phd: "Doctor of Philosophy",
};

module.exports = {
  CITIES, FX, FINE_CURRENCIES, NATIONALITIES, NAMES, MOTHER_TONGUE,
  SECTORS, UNIVERSITIES, DEGREE_BY_LEVEL, GCC,
};
