// Global variable to store the original DOM structure for regeneration
let originalDom = null;
let xliffVersion = null; // To handle version differences (1.x or 2.x)

document.getElementById("xliffFile").addEventListener("change", loadXLIFF);

function loadXLIFF(event) {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = function (e) {
    try {
      const content = e.target.result;
      const parser = new DOMParser();
      originalDom = parser.parseFromString(content, "application/xml");

      // Check for XML parsing errors
      if (originalDom.getElementsByTagName("parsererror").length) {
        alert("Error parsing XML. The file may be corrupt or not valid XLIFF.");
        return;
      }

      // Determine XLIFF version based on root element namespace
      const rootEl = originalDom.documentElement;
      const ns = rootEl.getAttribute("xmlns");
      if (ns && ns.includes("xliff.oasis-open.org/v2")) {
        xliffVersion = "2";
      } else if (rootEl.tagName.toLowerCase() === "xliff") {
        xliffVersion = "1";
      } else {
        alert(
          "File loaded, but could not determine XLIFF version (not v1 or v2). Displaying best effort.",
        );
        xliffVersion = "unknown";
      }

      displayXLIFF(originalDom);
      document.getElementById("saveButton").disabled = false;
    } catch (error) {
      console.error(error);
      alert("An error occurred during file reading or parsing.");
    }
  };
  reader.readAsText(file);
}

function getTranslatableUnits(dom) {
  if (xliffVersion === "2") {
    // XLIFF 2.x: <unit>
    return Array.from(dom.querySelectorAll("unit, segment"));
  } else {
    // XLIFF 1.x: <trans-unit>
    return Array.from(dom.getElementsByTagName("trans-unit"));
  }
}

function displayXLIFF(dom) {
  const tbody = document.getElementById("xliffTableBody");
  tbody.innerHTML = ""; // Clear existing content

  const units = getTranslatableUnits(dom);

  if (units.length === 0) {
    tbody.innerHTML =
      '<tr><td colspan="3" style="text-align: center;">No translatable units found.</td></tr>';
    return;
  }

  units.forEach((unit, index) => {
    let sourceText, targetText, noteText, targetNode;

    if (xliffVersion === "2") {
      // XLIFF 2.x structure often has <segment> within <unit>
      const segment = unit.querySelector("segment") || unit;
      sourceText = (segment.querySelector("source") || segment).textContent;
      targetNode = segment.querySelector("target");
      noteText = (unit.querySelector("note") || { textContent: "" })
        .textContent;
    } else {
      // XLIFF 1.x structure
      sourceText = (unit.querySelector("source") || { textContent: "" })
        .textContent;
      targetNode = unit.querySelector("target");
      noteText = (unit.querySelector("note") || { textContent: "" })
        .textContent;
    }

    targetText = targetNode ? targetNode.textContent : "";

    const row = tbody.insertRow();

    // Source Cell (Read-Only)
    const sourceCell = row.insertCell();
    sourceCell.textContent = sourceText;

    // Target Cell (Editable)
    const targetCell = row.insertCell();
    targetCell.textContent = targetText;
    // Add the attribute for in-place editing
    if (targetNode) {
      targetCell.setAttribute("contenteditable", "true");
      // Store a reference to the actual target node in the DOM for saving
      targetCell.dataset.unitIndex = index;
    } else {
      targetCell.textContent = "[MISSING TARGET TAG]";
    }

    // Note Cell (Read-Only)
    const noteCell = row.insertCell();
    noteCell.textContent = noteText;
  });
}

function saveEditedXLIFF() {
  if (!originalDom) {
    alert("No file loaded.");
    return;
  }

  const units = getTranslatableUnits(originalDom);
  const editableCells = document.querySelectorAll(
    '#xliffTableBody td[contenteditable="true"]',
  );

  // 1. Update the original DOM structure with edited text
  editableCells.forEach((cell) => {
    const index = parseInt(cell.dataset.unitIndex, 10);
    const newText = cell.textContent;

    const unit = units[index];

    let targetNode;
    if (xliffVersion === "2") {
      const segment = unit.querySelector("segment") || unit;
      targetNode = segment.querySelector("target");
    } else {
      targetNode = unit.querySelector("target");
    }

    if (targetNode) {
      // Clear and update the target tag in the stored DOM
      while (targetNode.firstChild) {
        targetNode.removeChild(targetNode.firstChild);
      }
      targetNode.appendChild(originalDom.createTextNode(newText));
    }
  });

  // 2. Serialize the updated DOM back into an XML string
  const serializer = new XMLSerializer();
  const newXliffString = serializer.serializeToString(originalDom);

  // 3. Create a Blob and trigger the download
  const blob = new Blob([newXliffString], {
    type: "application/xliff+xml",
  });
  const fileName = document.getElementById("xliffFile").files[0].name;
  const newFileName = "edited_" + fileName;

  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = newFileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);

  alert(`File successfully saved as "${newFileName}"`);
}
