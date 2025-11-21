import React, { useState, useEffect, useRef } from 'react';
import { FileText, Upload, ZoomIn, ZoomOut, ChevronLeft, ChevronRight } from 'lucide-react';

const MaerskPDFHighlighter = () => {
  const [pdfDoc, setPdfDoc] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [numPages, setNumPages] = useState(0);
  const [activeCitation, setActiveCitation] = useState(null);
  const [scale, setScale] = useState(1.5);
  const [pdfLoaded, setPdfLoaded] = useState(false);
  const canvasRef = useRef(null);
  const highlightLayerRef = useRef(null);

  // Citation mappings
  const citations = {
    1: { page: 3, text: "EBITDA of USD 2.3bn (USD 2.1bn)" },
    2: { page: 5, text: "EBITDA increased to USD 2.3bn (USD 2.1bn)" },
    3: { page: 15, text: "Gain on sale of non-current assets, etc., net" }
  };

  // Load PDF.js library
  useEffect(() => {
    const script = document.createElement('script');
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
    script.async = true;
    script.onload = () => {
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = 
        'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    };
    document.body.appendChild(script);
  }, []);

  // Handle file upload
  const handleFileUpload = async (event) => {
    const file = event.target.files[0];
    if (file && file.type === 'application/pdf') {
      const fileReader = new FileReader();
      fileReader.onload = async function() {
        const typedArray = new Uint8Array(this.result);
        try {
          const pdf = await window.pdfjsLib.getDocument(typedArray).promise;
          setPdfDoc(pdf);
          setNumPages(pdf.numPages);
          setPdfLoaded(true);
          setCurrentPage(1);
        } catch (error) {
          console.error('Error loading PDF:', error);
          alert('Error loading PDF. Please try again.');
        }
      };
      fileReader.readAsArrayBuffer(file);
    }
  };

  // Render PDF page with highlighting
  useEffect(() => {
    if (!pdfDoc || !pdfLoaded) return;

    const renderPage = async () => {
      try {
        const page = await pdfDoc.getPage(currentPage);
        const viewport = page.getViewport({ scale });
        
        // Render canvas
        const canvas = canvasRef.current;
        const context = canvas.getContext('2d');
        canvas.height = viewport.height;
        canvas.width = viewport.width;

        const renderContext = {
          canvasContext: context,
          viewport: viewport
        };
        await page.render(renderContext).promise;

        // Clear highlights
        const highlightLayer = highlightLayerRef.current;
        highlightLayer.innerHTML = '';

        // Apply highlighting if citation is active
        if (activeCitation && citations[activeCitation].page === currentPage) {
          await highlightTextInPDF(page, viewport, citations[activeCitation].text);
        }

      } catch (error) {
        console.error('Error rendering page:', error);
      }
    };

    renderPage();
  }, [pdfDoc, currentPage, scale, activeCitation, pdfLoaded]);

  // Function to highlight text in PDF
  const highlightTextInPDF = async (page, viewport, searchText) => {
    const textContent = await page.getTextContent();
    const highlightLayer = highlightLayerRef.current;
    
    // Normalize search text for better matching
    const normalizedSearch = searchText.toLowerCase().replace(/\s+/g, ' ').trim();
    
    // Build full text from items to find continuous matches
    let fullText = '';
    const textItems = [];
    
    textContent.items.forEach((item, index) => {
      const text = item.str;
      textItems.push({
        text: text,
        item: item,
        startIndex: fullText.length,
        endIndex: fullText.length + text.length
      });
      fullText += text + ' ';
    });
    
    const normalizedFullText = fullText.toLowerCase();
    
    // Find the search text in the full text
    const searchIndex = normalizedFullText.indexOf(normalizedSearch);
    
    if (searchIndex !== -1) {
      const searchEndIndex = searchIndex + normalizedSearch.length;
      
      // Find which text items overlap with the search range
      textItems.forEach(({ text, item, startIndex, endIndex }) => {
        // Check if this item overlaps with the search range
        if (startIndex < searchEndIndex && endIndex > searchIndex) {
          // Create highlight
          const tx = window.pdfjsLib.Util.transform(viewport.transform, item.transform);
          const fontSize = Math.sqrt((tx[2] * tx[2]) + (tx[3] * tx[3]));
          
          const highlight = document.createElement('div');
          highlight.style.position = 'absolute';
          highlight.style.left = `${tx[4]}px`;
          highlight.style.top = `${tx[5] - fontSize}px`;
          highlight.style.width = `${item.width * viewport.scale}px`;
          highlight.style.height = `${fontSize * 1.2}px`;
          highlight.style.backgroundColor = 'rgba(255, 255, 0, 0.4)';
          highlight.style.mixBlendMode = 'multiply';
          highlight.style.pointerEvents = 'none';
          
          highlightLayer.appendChild(highlight);
        }
      });
    } else {
      // Fallback: Try to match individual words
      const searchWords = normalizedSearch.split(' ').filter(w => w.length > 3);
      
      textContent.items.forEach((item) => {
        const itemText = item.str.toLowerCase();
        const shouldHighlight = searchWords.some(word => itemText.includes(word));
        
        if (shouldHighlight) {
          const tx = window.pdfjsLib.Util.transform(viewport.transform, item.transform);
          const fontSize = Math.sqrt((tx[2] * tx[2]) + (tx[3] * tx[3]));
          
          const highlight = document.createElement('div');
          highlight.style.position = 'absolute';
          highlight.style.left = `${tx[4]}px`;
          highlight.style.top = `${tx[5] - fontSize}px`;
          highlight.style.width = `${item.width * viewport.scale}px`;
          highlight.style.height = `${fontSize * 1.2}px`;
          highlight.style.backgroundColor = 'rgba(255, 255, 0, 0.4)';
          highlight.style.mixBlendMode = 'multiply';
          highlight.style.pointerEvents = 'none';
          
          highlightLayer.appendChild(highlight);
        }
      });
    }
  };

  const handleCitationClick = (num) => {
    setActiveCitation(num);
    setCurrentPage(citations[num].page);
  };

  const CitationButton = ({ num }) => (
    <button
      onClick={() => handleCitationClick(num)}
      className={`inline-flex items-center justify-center w-6 h-6 rounded text-xs font-bold cursor-pointer transition-all mx-0.5
        ${activeCitation === num 
          ? 'bg-orange-600 text-white ring-2 ring-orange-400 scale-110' 
          : 'bg-orange-500 text-white hover:bg-orange-600'}`}
      title={`Go to page ${citations[num].page}`}
    >
      {num}
    </button>
  );

  return (
    <div className="flex h-screen bg-gray-100">
      {/* Left Panel - PDF Viewer */}
      <div className="w-1/2 bg-white border-r border-gray-300 flex flex-col">
        {/* PDF Toolbar */}
        <div className="bg-gray-800 text-white px-4 py-3 flex items-center justify-between shadow-md">
          <div className="flex items-center gap-3">
            <FileText className="w-5 h-5" />
            <span className="font-semibold text-sm">
              {pdfLoaded ? 'Maersk Q2 2025 Interim Report.pdf' : 'No PDF Loaded'}
            </span>
          </div>
          <div className="flex items-center gap-4">
            <button 
              onClick={() => setScale(Math.max(0.5, scale - 0.2))}
              disabled={!pdfLoaded}
              className="hover:bg-gray-700 p-2 rounded transition-colors disabled:opacity-50" 
              title="Zoom Out"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="text-xs px-2 py-1 bg-gray-700 rounded">{Math.round(scale * 100)}%</span>
            <button 
              onClick={() => setScale(Math.min(3, scale + 0.2))}
              disabled={!pdfLoaded}
              className="hover:bg-gray-700 p-2 rounded transition-colors disabled:opacity-50" 
              title="Zoom In"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <div className="w-px h-6 bg-gray-600" />
            <label className="hover:bg-gray-700 p-2 rounded transition-colors cursor-pointer" title="Upload PDF">
              <Upload className="w-4 h-4" />
              <input 
                type="file" 
                accept="application/pdf" 
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>
          </div>
        </div>

        {/* Page Navigation */}
        {pdfLoaded && (
          <div className="bg-gray-100 px-4 py-3 flex items-center justify-between border-b border-gray-300">
            <button
              onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
              disabled={currentPage === 1}
              className="flex items-center gap-1 px-3 py-1.5 bg-white border border-gray-300 rounded hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-sm"
            >
              <ChevronLeft className="w-4 h-4" />
              Previous
            </button>
            
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-gray-700">Page</span>
              <input
                type="number"
                value={currentPage}
                onChange={(e) => setCurrentPage(Math.max(1, Math.min(numPages, parseInt(e.target.value) || 1)))}
                className="w-14 px-2 py-1 border border-gray-300 rounded text-center text-sm"
                min="1"
                max={numPages}
              />
              <span className="text-sm text-gray-500">/ {numPages}</span>
            </div>

            <button
              onClick={() => setCurrentPage(Math.min(numPages, currentPage + 1))}
              disabled={currentPage === numPages}
              className="flex items-center gap-1 px-3 py-1.5 bg-white border border-gray-300 rounded hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-sm"
            >
              Next
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* PDF Content Area */}
        <div className="flex-1 overflow-auto bg-gray-200 p-6">
          {!pdfLoaded ? (
            <div className="h-full flex items-center justify-center">
              <div className="text-center">
                <Upload className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-semibold text-gray-700 mb-2">Upload Maersk PDF</h3>
                <p className="text-gray-500 mb-4">Please upload the Maersk Q2 2025 PDF to begin</p>
                <label className="inline-flex items-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 cursor-pointer transition-colors">
                  <Upload className="w-5 h-5" />
                  <span>Choose PDF File</span>
                  <input 
                    type="file" 
                    accept="application/pdf" 
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>
              </div>
            </div>
          ) : (
            <div className="max-w-4xl mx-auto bg-white shadow-2xl">
              <div className="relative inline-block">
                <canvas ref={canvasRef} className="block" />
                <div 
                  ref={highlightLayerRef}
                  className="absolute top-0 left-0 pointer-events-none"
                  style={{ 
                    width: canvasRef.current?.width || 0,
                    height: canvasRef.current?.height || 0
                  }}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Right Panel - Analysis Text */}
      <div className="w-1/2 bg-gray-900 overflow-auto">
        <div className="p-8 max-w-3xl mx-auto">
          
          {/* Analysis Section */}
          <div className="mb-10">
            <h1 className="text-2xl font-bold text-white mb-6">Analysis</h1>
            <p className="text-gray-300 leading-relaxed mb-6">
              No extraordinary or one-off items affecting EBITDA were reported in Maersk's Q2 2025 results. 
              The report explicitly notes that EBITDA improvements stemmed from operational performance—
              including volume growth, cost control, and margin improvement across Ocean, Logistics & 
              Services, and Terminals segments <CitationButton num={1} /><CitationButton num={2} />. 
              Gains or losses from asset sales, which could qualify as extraordinary items, are shown 
              separately under EBIT and not included in EBITDA. The gain on sale of non-current assets 
              was USD 25 m in Q2 2025, significantly lower than USD 208 m in Q2 2024, but these affect 
              EBIT, not EBITDA <CitationButton num={3} />. Hence, Q2 2025 EBITDA reflects core operating 
              activities without one-off extraordinary adjustments.
            </p>
          </div>

          {/* Findings Section */}
          <div className="mb-10">
            <h2 className="text-xl font-bold text-white mb-6">Findings</h2>
            
            <div className="space-y-6">
              <div>
                <h3 className="text-blue-400 font-semibold mb-2">
                  Page 3 — Highlights Q2 2025
                </h3>
                <p className="text-gray-300 text-sm leading-relaxed">
                  EBITDA increase (USD 2.3 bn vs USD 2.1 bn prior year) attributed to operational improvements; 
                  no mention of extraordinary or one-off items. <CitationButton num={1} />
                </p>
              </div>

              <div>
                <h3 className="text-blue-400 font-semibold mb-2">
                  Page 5 — Review Q2 2025
                </h3>
                <p className="text-gray-300 text-sm leading-relaxed">
                  EBITDA rise driven by higher revenue and cost control across all segments; no extraordinary 
                  gains or losses included. <CitationButton num={2} />
                </p>
              </div>

              <div>
                <h3 className="text-blue-400 font-semibold mb-2">
                  Page 15 — Condensed Income Statement
                </h3>
                <p className="text-gray-300 text-sm leading-relaxed">
                  Gain on sale of non-current assets USD 25 m (vs USD 208 m prior year) reported separately 
                  below EBITDA; therefore, not part of EBITDA. <CitationButton num={3} />
                </p>
              </div>
            </div>
          </div>

          {/* Supporting Evidence Section */}
          <div>
            <h2 className="text-xl font-bold text-white mb-6">Supporting Evidence</h2>
            
            <div className="space-y-6">
              <div className="bg-gray-800 border-l-4 border-orange-500 p-5 rounded-r">
                <p className="text-gray-400 text-xs mb-3 flex items-center gap-2">
                  <CitationButton num={1} />
                  <span>A.P. Moller – Maersk Q2 2025 Interim Report (7 Aug 2025) — Page 3 →</span>
                </p>
                <p className="text-gray-300 text-sm italic leading-relaxed">
                  "Maersk's results continued to improve year-on-year ... EBITDA of USD 2.3 bn (USD 2.1 bn) ... 
                  driven by volume and other revenue growth in Ocean, margin improvements in Logistics & 
                  Services and significant top line growth in Terminals."
                </p>
              </div>

              <div className="bg-gray-800 border-l-4 border-orange-500 p-5 rounded-r">
                <p className="text-gray-400 text-xs mb-3 flex items-center gap-2">
                  <CitationButton num={2} />
                  <span>A.P. Moller – Maersk Q2 2025 Interim Report (7 Aug 2025) — Page 5 →</span>
                </p>
                <p className="text-gray-300 text-sm italic leading-relaxed">
                  "EBITDA increased to USD 2.3 bn (USD 2.1 bn) ... driven by higher revenue and cost management 
                  ... Ocean's EBITDA ... slightly increased by USD 36 m ... Logistics & Services contributed 
                  significantly with a USD 71 m increase ... Terminals' EBITDA increased by USD 50 m."
                </p>
              </div>

              <div className="bg-gray-800 border-l-4 border-orange-500 p-5 rounded-r">
                <p className="text-gray-400 text-xs mb-3 flex items-center gap-2">
                  <CitationButton num={3} />
                  <span>A.P. Moller – Maersk Q2 2025 Interim Report (7 Aug 2025) — Page 15 →</span>
                </p>
                <p className="text-gray-300 text-sm italic leading-relaxed">
                  "Gain on sale of non-current assets, etc., net 25 (208) ... Profit before depreciation, 
                  amortisation and impairment losses, etc. (EBITDA) 2,298"
                </p>
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
};

export default MaerskPDFHighlighter;