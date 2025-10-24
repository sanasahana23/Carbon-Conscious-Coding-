/******/ (() => { // webpackBootstrap
/******/ 	"use strict";
/******/ 	var __webpack_modules__ = ([
/* 0 */
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {


var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", ({ value: true }));
exports.activate = activate;
exports.deactivate = deactivate;
const vscode = __importStar(__webpack_require__(1));
const cp = __importStar(__webpack_require__(2));
const path = __importStar(__webpack_require__(3));
let statusBarItem;
let lastRun = 0;
let lastMeasurement = null;
const DEBOUNCE_MS = 2000; // 2 seconds
function mapCo2ToLevel(co2_g) {
    // thresholds are adjustable
    if (co2_g < 1)
        return { level: 'LOW', color: 'good' };
    if (co2_g < 10)
        return { level: 'MEDIUM', color: 'warning' };
    return { level: 'HIGH', color: 'error' };
}
function setStatus(co2_g, file) {
    if (!statusBarItem)
        return;
    if (co2_g === null) {
        statusBarItem.text = `$(leaf) CO₂: —`;
        statusBarItem.tooltip = 'No emission data';
        statusBarItem.color = undefined;
        return;
    }
    // Store measurement for dashboard
    if (file) {
        lastMeasurement = {
            file,
            co2_g,
            timestamp: Date.now()
        };
    }
    const { level, color } = mapCo2ToLevel(co2_g);
    statusBarItem.text = `$(leaf) CO₂: ${level}`;
    statusBarItem.tooltip = `File: ${file}\nEstimated CO₂: ${co2_g.toFixed(3)} g`;
    // color mapping: VSCode supports hex or theme colors; use semantic colors:
    if (color === 'good')
        statusBarItem.color = new vscode.ThemeColor('charts.green');
    else if (color === 'warning')
        statusBarItem.color = new vscode.ThemeColor('charts.yellow');
    else
        statusBarItem.color = new vscode.ThemeColor('charts.red');
}
function runPythonMeasure(pythonPath, scriptPath, filePath) {
    return new Promise((res) => {
        // Log all inputs
        console.log('Starting measurement with:');
        console.log(`- Python: ${pythonPath}`);
        console.log(`- Script: ${scriptPath}`);
        console.log(`- File: ${filePath}`);
        // 5 second timeout
        const timeout = setTimeout(() => {
            console.log('Measurement timed out');
            res({ error: 'Measurement timed out (5s limit)' });
        }, 5000);
        const cmd = `"${pythonPath}" "${scriptPath}" "${filePath}"`;
        console.log('Executing command:', cmd);
        const proc = cp.exec(cmd, { maxBuffer: 1024 * 1024 * 10 }, (err, stdout, stderr) => {
            clearTimeout(timeout); // Clear timeout
            // Log debug output if any
            if (stderr) {
                console.log('Debug output:', stderr);
                // Log all output for debugging
                if (stderr) {
                    console.log('Debug output:', stderr);
                }
                if (err) {
                    console.error('Python execution error:', err);
                    // Try to parse any JSON output we might have
                    try {
                        const parsed = JSON.parse(stdout || '{}');
                        if (parsed.error) {
                            return res({ error: parsed.error });
                        }
                        return res(parsed);
                    }
                    catch (_) {
                        return res({ error: `Python failed: ${err.message}` });
                    }
                }
                // Try to parse the output
                try {
                    const parsed = JSON.parse(stdout);
                    console.log('Parsed measurement:', parsed);
                    if (parsed.error) {
                        return res({ error: parsed.error });
                    }
                    if (typeof parsed.co2_g !== 'number') {
                        return res({ error: 'No valid CO2 measurement found' });
                    }
                    // Return successful measurement
                    return res({
                        co2_g: parsed.co2_g,
                        status: parsed.status || 'success'
                    });
                }
                catch (e) {
                    console.error('Failed to parse Python output:', e);
                    return res({ error: 'Invalid measurement result' });
                }
            }
        });
        // Kill the process if it exceeds timeout
        setTimeout(() => {
            try {
                proc.kill();
            }
            catch (e) {
                console.log('Error killing process:', e);
            }
        }, 4500); // Kill slightly before timeout
    });
}
function activate(context) {
    console.log('Carbon-Conscious Coding extension activated');
    statusBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
    statusBarItem.command = 'carbonConscious.showDashboard';
    statusBarItem.show();
    setStatus(null);
    const pythonPathConfig = vscode.workspace.getConfiguration('carbonConscious').get('pythonPath') || 'C:/Users/sahan/AppData/Local/Programs/Python/Python313/python.exe';
    const backendScript = context.asAbsolutePath(path.join('backend', 'measure.py'));
    // Command to open a detailed dashboard
    const showDashboardCmd = vscode.commands.registerCommand('carbonConscious.showDashboard', async () => {
        const panel = vscode.window.createWebviewPanel('carbonDashboard', 'Carbon Dashboard', vscode.ViewColumn.One, {});
        const getDashboardContent = () => {
            if (!lastMeasurement) {
                return `
          <html>
          <head>
            <style>
              body { font-family: var(--vscode-font-family); padding: 20px; }
              .empty-state { text-align: center; color: var(--vscode-descriptionForeground); margin-top: 40px; }
              .info { margin: 20px 0; padding: 10px; background: var(--vscode-textBlockQuote-background); }
            </style>
          </head>
          <body>
            <h2>Carbon-Conscious Coding Dashboard</h2>
            <div class="empty-state">
              <p>No measurements yet</p>
              <p>Save a Python, JavaScript, or TypeScript file to see its carbon footprint.</p>
            </div>
            <div class="info">
              <h3>Getting Started</h3>
              <ul>
                <li>Extension measures CO₂ emissions when you save supported files</li>
                <li>Supports Python, JavaScript, and TypeScript files</li>
                <li>Shows real-time emission levels in the status bar</li>
                <li>Set "carbonConscious.pythonPath" in settings if you need a custom Python path</li>
              </ul>
            </div>
          </body>
          </html>
        `;
            }
            const { file, co2_g, timestamp } = lastMeasurement;
            const { level, color } = mapCo2ToLevel(co2_g);
            const time = new Date(timestamp).toLocaleTimeString();
            const colorClass = color === 'good' ? 'green' : color === 'warning' ? 'yellow' : 'red';
            return `
        <html>
        <head>
          <style>
            body { font-family: var(--vscode-font-family); padding: 20px; }
            .measurement { margin: 20px 0; padding: 15px; background: var(--vscode-textBlockQuote-background); }
            .level { font-weight: bold; }
            .level.green { color: var(--vscode-charts-green); }
            .level.yellow { color: var(--vscode-charts-yellow); }
            .level.red { color: var(--vscode-charts-red); }
            .detail { margin: 10px 0; }
            .file { font-family: var(--vscode-editor-font-family); }
          </style>
        </head>
        <body>
          <h2>Carbon-Conscious Coding Dashboard</h2>
          
          <div class="measurement">
            <h3>Latest Measurement</h3>
            <div class="detail">
              <strong>File:</strong> <span class="file">${file}</span>
            </div>
            <div class="detail">
              <strong>Emission Level:</strong> 
              <span class="level ${colorClass}">${level}</span>
            </div>
            <div class="detail">
              <strong>CO₂ Emission:</strong> ${co2_g.toFixed(3)} g
            </div>
            <div class="detail">
              <strong>Measured at:</strong> ${time}
            </div>
          </div>

          <div class="tips">
            <h3>Tips for Lower Emissions</h3>
            <ul>
              <li>Optimize loops and data structures</li>
              <li>Use efficient algorithms</li>
              <li>Minimize unnecessary computations</li>
              <li>Consider caching frequently accessed data</li>
            </ul>
          </div>
        </body>
        </html>
      `;
        };
        panel.webview.html = getDashboardContent();
    });
    context.subscriptions.push(showDashboardCmd);
    // Save listener
    context.subscriptions.push(vscode.workspace.onDidSaveTextDocument(async (doc) => {
        const now = Date.now();
        if (now - lastRun < DEBOUNCE_MS)
            return;
        lastRun = now;
        // only analyze certain languages — for now analyze Python / JS / TS files (adjustable)
        const supported = ['python', 'javascript', 'typescript'];
        if (!supported.includes(doc.languageId)) {
            setStatus(null);
            return;
        }
        setStatus(null); // show measuring state
        statusBarItem.text = '$(sync~spin) CO₂: measuring...';
        try {
            console.log('Starting measurement for file:', doc.fileName);
            const res = await runPythonMeasure(pythonPathConfig, backendScript, doc.fileName);
            console.log('Measurement result:', res);
            if (res.error) {
                console.error('Measurement error:', res.error);
                statusBarItem.text = '$(alert) CO₂: error';
                statusBarItem.tooltip = `Error measuring emissions.\nDetails: ${res.error}`;
                vscode.window.showErrorMessage(`Carbon measurement failed: ${res.error}`);
                statusBarItem.color = new vscode.ThemeColor('charts.red');
                return;
            }
            if (res.co2_g === undefined) {
                console.error('No CO2 measurement in result:', res);
                statusBarItem.text = '$(alert) CO₂: invalid';
                statusBarItem.tooltip = 'Failed to get valid CO2 measurement';
                vscode.window.showErrorMessage('Failed to get valid CO2 measurement');
                return;
            }
            const co2_g = Number(res.co2_g);
            console.log('CO2 measurement (g):', co2_g);
            if (isNaN(co2_g)) {
                statusBarItem.text = '$(alert) CO₂: invalid';
                statusBarItem.tooltip = 'Invalid CO2 measurement value';
                vscode.window.showErrorMessage('Invalid CO2 measurement value');
                return;
            }
            setStatus(co2_g, doc.fileName);
        }
        catch (e) {
            statusBarItem.text = '$(alert) CO₂: error';
            statusBarItem.tooltip = `Exception: ${e?.message ?? e}`;
        }
    }));
    context.subscriptions.push(statusBarItem);
}
function deactivate() {
    // clean up if needed
}


/***/ }),
/* 1 */
/***/ ((module) => {

module.exports = require("vscode");

/***/ }),
/* 2 */
/***/ ((module) => {

module.exports = require("child_process");

/***/ }),
/* 3 */
/***/ ((module) => {

module.exports = require("path");

/***/ })
/******/ 	]);
/************************************************************************/
/******/ 	// The module cache
/******/ 	var __webpack_module_cache__ = {};
/******/ 	
/******/ 	// The require function
/******/ 	function __webpack_require__(moduleId) {
/******/ 		// Check if module is in cache
/******/ 		var cachedModule = __webpack_module_cache__[moduleId];
/******/ 		if (cachedModule !== undefined) {
/******/ 			return cachedModule.exports;
/******/ 		}
/******/ 		// Create a new module (and put it into the cache)
/******/ 		var module = __webpack_module_cache__[moduleId] = {
/******/ 			// no module.id needed
/******/ 			// no module.loaded needed
/******/ 			exports: {}
/******/ 		};
/******/ 	
/******/ 		// Execute the module function
/******/ 		__webpack_modules__[moduleId].call(module.exports, module, module.exports, __webpack_require__);
/******/ 	
/******/ 		// Return the exports of the module
/******/ 		return module.exports;
/******/ 	}
/******/ 	
/************************************************************************/
/******/ 	
/******/ 	// startup
/******/ 	// Load entry module and return exports
/******/ 	// This entry module is referenced by other modules so it can't be inlined
/******/ 	var __webpack_exports__ = __webpack_require__(0);
/******/ 	module.exports = __webpack_exports__;
/******/ 	
/******/ })()
;
//# sourceMappingURL=extension.js.map