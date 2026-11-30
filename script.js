
// ==========================================
// CONVERTLY - IMAGE CONVERTER
// ==========================================


// ELEMENTS

const fileInput = document.getElementById("fileInput");
const uploadArea = document.getElementById("uploadArea");

const formatSelect = document.getElementById("formatSelect");
const qualitySlider = document.getElementById("qualitySlider");
const qualityValue = document.getElementById("qualityValue");
const qualityContainer = document.getElementById("qualityContainer");

const fileQueue = document.getElementById("fileQueue");
const queueCount = document.getElementById("queueCount");

const convertAllButton = document.getElementById("convertAllButton");
const downloadAllButton = document.getElementById("downloadAllButton");
const clearButton = document.getElementById("clearButton");

const status = document.getElementById("status");

const progressContainer = document.getElementById("progressContainer");
const progressText = document.getElementById("progressText");
const progressPercentage = document.getElementById("progressPercentage");
const progressTrack = document.getElementById("progressTrack");
const progressFill = document.getElementById("progressFill");


// SETTINGS

const allowedTypes = [
    "image/png",
    "image/jpeg",
    "image/webp"
];

const MAX_FILE_SIZE = 20 * 1024 * 1024;
const MAX_FILES = 20;


// STATE

let files = [];
let nextId = 1;
let isProcessing = false;


// ==========================================
// UTILITY FUNCTIONS
// ==========================================


// FORMAT FILE SIZE

function formatFileSize(bytes) {
    if (bytes < 1024) {
        return bytes + " B";
    }

    if (bytes < 1024 * 1024) {
        return (bytes / 1024).toFixed(2) + " KB";
    }

    return (bytes / (1024 * 1024)).toFixed(2) + " MB";
}


// SHOW STATUS MESSAGE

function showStatus(message, type = "") {
    status.textContent = message;
    status.className = "status " + type;
}


// RELEASE OBJECT URLS

function releaseFileURLs(file) {
    if (file.previewURL) {
        URL.revokeObjectURL(file.previewURL);
    }

    if (file.convertedURL) {
        URL.revokeObjectURL(file.convertedURL);
    }
}


// RESET CONVERTED DATA

function resetConvertedFile(file) {
    if (file.convertedURL) {
        URL.revokeObjectURL(file.convertedURL);
    }

    file.convertedURL = null;
    file.convertedBlob = null;
    file.convertedName = "";
    file.convertedSize = "";
    file.difference = "";
    file.state = "Waiting";
    file.error = "";
}


// ==========================================
// PROGRESS BAR
// ==========================================


function updateBatchProgress(current, total) {
    const percentage = total === 0
        ? 0
        : Math.round((current / total) * 100);

    progressContainer.hidden = false;

    progressText.textContent =
        "Converting " + current + " of " + total + " images";

    progressPercentage.textContent = percentage + "%";

    progressFill.style.width = percentage + "%";

    progressTrack.setAttribute("aria-valuenow", percentage);
}


function hideBatchProgress() {
    progressContainer.hidden = true;
    progressFill.style.width = "0%";
    progressPercentage.textContent = "0%";
    progressTrack.setAttribute("aria-valuenow", 0);
}


// ==========================================
// ADD FILES
// ==========================================


function addFiles(selectedFiles) {
    if (isProcessing) return;

    let added = 0;
    let rejected = 0;
    let tooLarge = 0;
    let queueFull = 0;

    for (const file of selectedFiles) {

        if (!allowedTypes.includes(file.type)) {
            rejected++;
            continue;
        }

        if (file.size > MAX_FILE_SIZE) {
            tooLarge++;
            continue;
        }

        if (files.length >= MAX_FILES) {
            queueFull++;
            continue;
        }

        const newFile = {
            id: nextId++,
            original: file,

            previewURL: URL.createObjectURL(file),

            convertedURL: null,
            convertedBlob: null,
            convertedName: "",

            dimensions: "",
            convertedSize: "",
            difference: "",

            state: "Waiting",
            error: ""
        };

        files.push(newFile);

        loadDimensions(file).then(dimensions => {

            const matchingFile = files.find(
                item => item.id === newFile.id
            );

            if (matchingFile) {
                matchingFile.dimensions = dimensions;
                renderQueue();
            }

        });

        added++;
    }

    const messages = [];

    if (added > 0) {
        messages.push(added + " image(s) added");
    }

    if (rejected > 0) {
        messages.push(rejected + " unsupported file(s) skipped");
    }

    if (tooLarge > 0) {
        messages.push(tooLarge + " file(s) exceeded the 20 MB limit");
    }

    if (queueFull > 0) {
        messages.push("Queue limit reached (20 images maximum)");
    }

    if (messages.length > 0) {
        showStatus(
            messages.join(". ") + ".",
            added > 0 ? "success" : "error"
        );
    }

    renderQueue();
}


// ==========================================
// RENDER QUEUE
// ==========================================


function renderQueue() {

    fileQueue.replaceChildren();

    queueCount.textContent =
        files.length + (files.length === 1 ? " image" : " images");


    if (files.length === 0) {

        const emptyMessage = document.createElement("p");

        emptyMessage.className = "empty-message";
        emptyMessage.textContent = "No images selected yet.";

        fileQueue.appendChild(emptyMessage);
    }


    for (const file of files) {

        const card = document.createElement("article");

        card.className = "file-card";
        card.dataset.id = file.id;


        // TOP SECTION

        const top = document.createElement("div");
        top.className = "file-card-top";


        // THUMBNAIL

        const thumbnail = document.createElement("img");

        thumbnail.className = "file-thumbnail";
        thumbnail.src = file.previewURL;
        thumbnail.alt = "Preview of " + file.original.name;


        // FILE DETAILS

        const details = document.createElement("div");
        details.className = "file-details";


        const name = document.createElement("h4");
        name.textContent = file.original.name;


        const format = document.createElement("p");

        format.textContent =
            "Format: " + file.original.type.split("/")[1].toUpperCase();


        const size = document.createElement("p");

        size.textContent =
            "Size: " + formatFileSize(file.original.size);


        const dimensions = document.createElement("p");

        dimensions.textContent = file.dimensions
            ? "Dimensions: " + file.dimensions
            : "Dimensions: Loading...";


        details.append(name, format, size, dimensions);

        top.append(thumbnail, details);


        // FILE STATUS

        const fileStatus = document.createElement("p");

        fileStatus.className = "file-status";


        if (file.state === "Converted") {

            fileStatus.classList.add("success");

            fileStatus.textContent =
                "Converted successfully — " +
                file.convertedSize + " | " + file.difference;

        } else if (file.state === "Error") {

            fileStatus.classList.add("error");

            fileStatus.textContent = "Error: " + file.error;

        } else {

            fileStatus.textContent = file.state;
        }


        // ACTION BUTTONS

        const actions = document.createElement("div");

        actions.className = "file-actions";


        const convertButton = document.createElement("button");

        convertButton.textContent = "Convert";
        convertButton.dataset.action = "convert";

        convertButton.disabled =
            isProcessing || file.state === "Converted";


        const removeButton = document.createElement("button");

        removeButton.textContent = "Remove";
        removeButton.className = "remove-button";
        removeButton.dataset.action = "remove";

        removeButton.disabled = isProcessing;


        actions.append(convertButton, removeButton);


        // CONVERTED FILE DOWNLOAD

        if (file.convertedURL) {

            const downloadLink = document.createElement("a");

            downloadLink.textContent = "Download";
            downloadLink.href = file.convertedURL;
            downloadLink.download = file.convertedName;

            actions.appendChild(downloadLink);


            // BEFORE AND AFTER COMPARISON

            const comparison = document.createElement("div");

            comparison.className = "comparison";


            // ORIGINAL IMAGE

            const originalPanel = document.createElement("div");

            const originalTitle = document.createElement("h5");

            originalTitle.textContent = "Original";


            const originalImage = document.createElement("img");

            originalImage.src = file.previewURL;
            originalImage.alt = "Original image";


            const originalSize = document.createElement("p");

            originalSize.textContent =
                formatFileSize(file.original.size);


            originalPanel.append(
                originalTitle,
                originalImage,
                originalSize
            );


            // CONVERTED IMAGE

            const convertedPanel = document.createElement("div");

            const convertedTitle = document.createElement("h5");

            convertedTitle.textContent = "Converted";


            const convertedImage = document.createElement("img");

            convertedImage.src = file.convertedURL;
            convertedImage.alt = "Converted image";


            const newSize = document.createElement("p");

            newSize.textContent = file.convertedSize;


            convertedPanel.append(
                convertedTitle,
                convertedImage,
                newSize
            );


            comparison.append(originalPanel, convertedPanel);

            card.append(top, fileStatus, actions, comparison);

        } else {

            card.append(top, fileStatus, actions);
        }


        fileQueue.appendChild(card);
    }

    updateButtons();
}


// ==========================================
// UPDATE BUTTONS
// ==========================================


function updateButtons() {

    const hasFiles = files.length > 0;

    const hasConvertedFiles = files.some(
        file => file.convertedBlob
    );


    convertAllButton.disabled =
        !hasFiles ||
        isProcessing ||
        files.every(file => file.state === "Converted");


    downloadAllButton.disabled =
        !hasConvertedFiles || isProcessing;


    clearButton.disabled =
        !hasFiles || isProcessing;


    formatSelect.disabled = isProcessing;

    qualitySlider.disabled = isProcessing;

    fileInput.disabled = isProcessing;


    uploadArea.classList.toggle(
        "upload-disabled",
        isProcessing
    );
}


// ==========================================
// LOAD IMAGE DIMENSIONS
// ==========================================


function loadDimensions(file) {

    return new Promise(resolve => {

        const image = new Image();

        const url = URL.createObjectURL(file);


        image.onload = function () {

            resolve(
                image.width + " × " + image.height + " pixels"
            );

            URL.revokeObjectURL(url);
        };


        image.onerror = function () {

            resolve("Unavailable");

            URL.revokeObjectURL(url);
        };


        image.src = url;
    });
}


// ==========================================
// CONVERT IMAGE
// ==========================================


function convertFile(file) {

    return new Promise((resolve, reject) => {

        const image = new Image();

        const sourceURL = URL.createObjectURL(file.original);


        image.onload = function () {

            URL.revokeObjectURL(sourceURL);


            const canvas = document.createElement("canvas");

            const context = canvas.getContext("2d");


            if (!context) {
                reject(new Error("Could not create image canvas."));
                return;
            }


            canvas.width = image.width;
            canvas.height = image.height;


            const outputFormat = formatSelect.value;

            const quality =
                Number(qualitySlider.value) / 100;


            // JPG DOES NOT SUPPORT TRANSPARENCY

            if (outputFormat === "image/jpeg") {

                context.fillStyle = "#ffffff";

                context.fillRect(
                    0,
                    0,
                    canvas.width,
                    canvas.height
                );
            }


            context.drawImage(image, 0, 0);


            canvas.toBlob(blob => {

                if (!blob) {

                    reject(
                        new Error("Image conversion failed.")
                    );

                    return;
                }

                resolve(blob);

            }, outputFormat, quality);
        };


        image.onerror = function () {

            URL.revokeObjectURL(sourceURL);

            reject(
                new Error("Could not read this image.")
            );
        };


        image.src = sourceURL;
    });
}


// ==========================================
// CONVERT QUEUE ITEM
// ==========================================


async function convertQueueItem(file) {

    file.state = "Converting";

    file.error = "";

    renderQueue();


    try {

        const blob = await convertFile(file);


        if (file.convertedURL) {
            URL.revokeObjectURL(file.convertedURL);
        }


        file.convertedBlob = blob;

        file.convertedURL = URL.createObjectURL(blob);


        // OUTPUT EXTENSION

        const outputFormat = formatSelect.value;

        const extension = outputFormat === "image/jpeg"
            ? "jpg"
            : outputFormat.split("/")[1];


        const originalName = file.original.name.replace(
            /\.[^.]+$/,
            ""
        );


        file.convertedName =
            originalName + "." + extension;


        // FILE SIZE

        file.convertedSize = formatFileSize(blob.size);


        // SIZE DIFFERENCE

        const difference =
            file.original.size - blob.size;


        if (difference > 0) {

            const percentage =
                difference / file.original.size * 100;


            file.difference =
                formatFileSize(difference) +
                " saved (" +
                percentage.toFixed(1) +
                "% smaller)";

        } else if (difference < 0) {

            file.difference =
                formatFileSize(Math.abs(difference)) +
                " larger";

        } else {

            file.difference = "No size difference";
        }


        file.state = "Converted";

    } catch (error) {

        file.state = "Error";

        file.error = error.message;
    }


    renderQueue();
}


// ==========================================
// CONVERT SINGLE FILE
// ==========================================


async function convertSingleFile(id) {

    if (isProcessing) return;


    const file = files.find(
        item => item.id === id
    );


    if (!file || file.state === "Converted") return;


    isProcessing = true;

    hideBatchProgress();

    renderQueue();

    showStatus("Converting image...");


    try {

        await convertQueueItem(file);

    } finally {

        isProcessing = false;

        renderQueue();
    }


    if (file.state === "Converted") {

        showStatus(
            "Image converted successfully!",
            "success"
        );

    } else {

        showStatus(
            file.error,
            "error"
        );
    }
}


// ==========================================
// CONVERT ALL FILES
// ==========================================


async function convertAllFiles() {

    if (isProcessing || files.length === 0) return;


    const filesToConvert = files.filter(
        file => file.state !== "Converted"
    );


    if (filesToConvert.length === 0) return;


    isProcessing = true;

    renderQueue();


    let completed = 0;

    let failed = 0;

    const total = filesToConvert.length;


    showStatus("Starting batch conversion...");

    updateBatchProgress(0, total);


    try {

        for (const file of filesToConvert) {

            await convertQueueItem(file);


            if (file.state === "Converted") {

                completed++;

            } else {

                failed++;
            }


            updateBatchProgress(
                completed + failed,
                total
            );
        }

    } finally {

        isProcessing = false;

        renderQueue();
    }


    if (failed === 0) {

        showStatus(
            completed + " image(s) converted successfully!",
            "success"
        );

    } else {

        showStatus(
            completed + " converted, " +
            failed +
            " failed. Check the file statuses.",
            "error"
        );
    }
}


// ==========================================
// DOWNLOAD ALL AS ZIP
// ==========================================


async function downloadAllFiles() {

    if (isProcessing) return;


    const convertedFiles = files.filter(
        file => file.convertedBlob
    );


    if (convertedFiles.length === 0) {

        showStatus(
            "There are no converted files to download.",
            "error"
        );

        return;
    }


    if (typeof JSZip === "undefined") {

        showStatus(
            "ZIP library could not load. Check your internet connection.",
            "error"
        );

        return;
    }


    isProcessing = true;

    renderQueue();

    showStatus("Creating your ZIP file...");


    try {

        const zip = new JSZip();

        const usedNames = new Set();


        convertedFiles.forEach(file => {

            const originalName = file.convertedName;

            const dot = originalName.lastIndexOf(".");


            const base = dot === -1
                ? originalName
                : originalName.slice(0, dot);


            const extension = dot === -1
                ? ""
                : originalName.slice(dot);


            let name = originalName;

            let counter = 1;


            // ENSURE UNIQUE FILENAMES

            while (usedNames.has(name.toLowerCase())) {

                name =
                    base +
                    " (" + counter + ")" +
                    extension;

                counter++;
            }


            usedNames.add(name.toLowerCase());

            zip.file(name, file.convertedBlob);
        });


        const zipBlob = await zip.generateAsync({
            type: "blob"
        });


        const zipURL = URL.createObjectURL(zipBlob);

        const link = document.createElement("a");


        link.href = zipURL;

        link.download = "convertly-images.zip";


        document.body.appendChild(link);

        link.click();

        link.remove();


        setTimeout(() => {
            URL.revokeObjectURL(zipURL);
        }, 1000);


        showStatus(
            "Your ZIP file is ready!",
            "success"
        );

    } catch (error) {

        showStatus(
            "Could not create ZIP file: " + error.message,
            "error"
        );

    } finally {

        isProcessing = false;

        renderQueue();
    }
}


// ==========================================
// FILE INPUT
// ==========================================


fileInput.addEventListener("change", function () {

    addFiles(fileInput.files);

    fileInput.value = "";
});


// ==========================================
// DRAG AND DROP
// ==========================================


uploadArea.addEventListener("dragover", function (event) {

    event.preventDefault();

    if (isProcessing) return;

    uploadArea.classList.add("dragging");
});


uploadArea.addEventListener("dragleave", function (event) {

    if (!uploadArea.contains(event.relatedTarget)) {

        uploadArea.classList.remove("dragging");
    }
});


uploadArea.addEventListener("drop", function (event) {

    event.preventDefault();

    uploadArea.classList.remove("dragging");


    if (isProcessing) return;


    addFiles(event.dataTransfer.files);
});


// ==========================================
// FILE QUEUE BUTTONS
// ==========================================


fileQueue.addEventListener("click", function (event) {

    const button = event.target.closest(
        "button[data-action]"
    );


    if (!button || isProcessing) return;


    const card = button.closest(".file-card");

    if (!card) return;


    const id = Number(card.dataset.id);

    const action = button.dataset.action;


    // CONVERT

    if (action === "convert") {

        convertSingleFile(id);
    }


    // REMOVE

    if (action === "remove") {

        const index = files.findIndex(
            file => file.id === id
        );


        if (index !== -1) {

            releaseFileURLs(files[index]);

            files.splice(index, 1);

            renderQueue();

            showStatus("Image removed from the queue.");
        }
    }
});


// ==========================================
// MAIN BUTTONS
// ==========================================


convertAllButton.addEventListener(
    "click",
    convertAllFiles
);


downloadAllButton.addEventListener(
    "click",
    downloadAllFiles
);


// ==========================================
// CLEAR QUEUE
// ==========================================


clearButton.addEventListener("click", function () {

    if (isProcessing) return;


    files.forEach(releaseFileURLs);

    files = [];

    fileInput.value = "";


    hideBatchProgress();

    renderQueue();

    showStatus("All files removed from the queue.");
});


// ==========================================
// QUALITY SLIDER
// ==========================================


qualitySlider.addEventListener("input", function () {

    qualityValue.textContent =
        qualitySlider.value + "%";
});


qualitySlider.addEventListener("change", function () {

    if (isProcessing) return;


    files.forEach(resetConvertedFile);


    renderQueue();

    showStatus(
        "Quality changed. Convert your images again."
    );
});


// ==========================================
// OUTPUT FORMAT
// ==========================================


function updateQualityControl() {

    qualityContainer.hidden =
        formatSelect.value === "image/png";
}


formatSelect.addEventListener("change", function () {

    if (isProcessing) return;


    files.forEach(resetConvertedFile);


    updateQualityControl();

    renderQueue();

    showStatus(
        "Output format changed. Convert your images again."
    );
});


// ==========================================
// INITIAL DISPLAY
// ==========================================


updateQualityControl();

qualityValue.textContent = qualitySlider.value + "%";

renderQueue();

