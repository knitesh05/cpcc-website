const studyMaterialCategories = [
  "Mathematics",
  "Physics",
  "Chemistry",
  "Biology",
  "Computer Science",
  "English",
  "General Knowledge",
  "Reasoning",
  "Previous Year Question Papers",
  "Practice Sets",
  "Mock Tests",
  "Notes & Reference Materials"
];

const cpccCuratedMaterials = [
  ...["Mathematics", "Physics", "Chemistry", "Biology", "English"].map(category => ({
    title: "NCERT Textbooks (Classes I-XII)",
    category,
    description: "Browse the official NCERT textbook portal by class and subject. Available books can be viewed or downloaded from NCERT.",
    url: "https://ncert.nic.in/textbook.php",
    resourceType: "portal",
    sourceName: "NCERT"
  })),
  {
    title: "CBSE Academic Resources",
    category: "Computer Science",
    description: "Official CBSE academic portal. Browse its current curriculum and publication indexes for available computer-related resources.",
    url: "https://cbseacademic.nic.in/",
    resourceType: "portal",
    sourceName: "CBSE Academic"
  },
  {
    title: "CBSE CCT Weekly Practice",
    category: "Practice Sets",
    description: "A weekly practice resource linked from CBSE Academic and hosted on DIKSHA.",
    url: "https://diksha.gov.in/get/dial/R5Z7P5",
    resourceType: "practice",
    sourceName: "CBSE Academic / DIKSHA"
  },
  {
    title: "National Test Abhyas",
    category: "Mock Tests",
    description: "National Testing Agency practice platform with exam-level mock tests for engineering and medical preparation.",
    url: "https://nta.ac.in/Abhyas",
    resourceType: "practice",
    sourceName: "National Testing Agency"
  },
  {
    title: "DIKSHA Learning Library",
    category: "Notes & Reference Materials",
    description: "Browse the Ministry of Education's digital learning platform for textbooks, videos and interactive learning resources.",
    url: "https://diksha.gov.in/",
    resourceType: "portal",
    sourceName: "DIKSHA / Ministry of Education"
  },
  {
    title: "Existing CPCC SSC PDF",
    category: "Notes & Reference Materials",
    description: "An SSC preparation PDF already included in the CPCC website files.",
    url: "ssc.pdf",
    resourceType: "pdf",
    sourceName: "CPCC website",
    download: true
  }
];

if (typeof module !== "undefined" && module.exports) {
  module.exports = { studyMaterialCategories, cpccCuratedMaterials };
}

if (typeof window !== "undefined" && typeof document !== "undefined") {
  const categoryIcons = {
    Mathematics: "∑",
    Physics: "⚛",
    Chemistry: "⚗",
    Biology: "✿",
    "Computer Science": "⌘",
    English: "Aa",
    "General Knowledge": "◎",
    Reasoning: "◇",
    "Previous Year Question Papers": "▤",
    "Practice Sets": "✓",
    "Mock Tests": "◷",
    "Notes & Reference Materials": "▧"
  };

  function createMaterialCard(material) {
    const article = document.createElement("article");
    article.className = "library-card";

    const icon = document.createElement("span");
    icon.className = "library-icon";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = categoryIcons[material.category] || "↗";

    const category = document.createElement("span");
    category.className = "library-category";
    category.textContent = material.category;

    const title = document.createElement("h3");
    title.textContent = material.title;

    const description = document.createElement("p");
    description.textContent = material.description;

    const source = document.createElement("small");
    source.className = "library-source";
    source.textContent = `Source: ${material.sourceName}`;

    const link = document.createElement("a");
    link.className = "button button-outline";
    link.href = material.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = material.resourceType === "pdf" ? "Open PDF" : "Open resource";
    if (material.download && material.url === "ssc.pdf") {
      link.removeAttribute("target");
      link.removeAttribute("rel");
      link.download = "";
      link.textContent = "View or download PDF";
    }

    article.append(icon, category, title, description, source, link);
    return article;
  }

  async function mountStudyMaterialLibrary(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;

    container.innerHTML = `
      <div class="library-toolbar">
        <label class="sr-only" for="${containerId}-search">Search study materials</label>
        <input id="${containerId}-search" type="search" placeholder="Search materials or sources">
        <label class="sr-only" for="${containerId}-category">Filter by category</label>
        <select id="${containerId}-category">
          <option value="">All categories</option>
          ${studyMaterialCategories.map(category => `<option value="${category}">${category}</option>`).join("")}
        </select>
      </div>
      <p class="library-status" id="${containerId}-status" role="status"></p>
      <div class="library-grid" id="${containerId}-grid"></div>`;

    const search = document.getElementById(`${containerId}-search`);
    const category = document.getElementById(`${containerId}-category`);
    const status = document.getElementById(`${containerId}-status`);
    const grid = document.getElementById(`${containerId}-grid`);
    let materials = cpccCuratedMaterials.slice();

    function render() {
      const query = search.value.trim().toLocaleLowerCase();
      const selectedCategory = category.value;
      const visible = materials.filter(material =>
        (!selectedCategory || material.category === selectedCategory) &&
        (!query || `${material.title} ${material.description} ${material.category} ${material.sourceName}`
          .toLocaleLowerCase().includes(query))
      );
      if (visible.length) {
        grid.replaceChildren(...visible.map(createMaterialCard));
      } else {
        const empty = document.createElement("p");
        empty.className = "library-empty";
        empty.textContent = selectedCategory || query
          ? "No verified resources are available for this search yet."
          : "No verified public resources are available yet.";
        grid.replaceChildren(empty);
      }
      status.textContent = visible.length
        ? `${visible.length} verified resource${visible.length === 1 ? "" : "s"} available.`
        : selectedCategory || query
          ? "No verified resources are available for this search yet."
          : "No verified public resources are available yet.";
    }

    search.addEventListener("input", render);
    category.addEventListener("change", render);
    render();

    try {
      const response = await fetch("/api/study-materials", { cache: "no-store" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      if (!Array.isArray(data.materials)) throw new Error("Invalid materials response");
      materials = materials.concat(data.materials);
      render();
    } catch (error) {
      status.textContent += " Admin-added resources could not be loaded.";
      console.error("Could not load admin-added study materials:", error);
    }
  }

  window.CPCCStudyMaterials = {
    categories: studyMaterialCategories,
    curated: cpccCuratedMaterials,
    mount: mountStudyMaterialLibrary
  };
}
