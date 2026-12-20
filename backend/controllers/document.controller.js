const pdfParse=require("pdf-parse");

async function extractPdf(req,res){
 const data=typeof req.body?.data==="string"?req.body.data:"";
 const match=data.match(/^data:application\/pdf;base64,([A-Za-z0-9+/=]+)$/);
 if(!match)return res.status(400).json({error:"Upload a valid PDF file."});
 const buffer=Buffer.from(match[1],"base64");
 if(buffer.length<8||buffer.length>5*1024*1024)return res.status(413).json({error:"PDF must be between 8 bytes and 5 MB."});
 if(buffer.subarray(0,5).toString("ascii")!=="%PDF-")return res.status(400).json({error:"The uploaded file is not a valid PDF."});
 try{
  const parsed=await pdfParse(buffer,{max:40});
  const pages=Number(parsed.numpages)||0;
  if(pages>40)return res.status(413).json({error:"PDF is too long. Maximum 40 pages per file."});
  const extracted=String(parsed.text||"").replace(/\u0000/g,"").trim();
  if(!extracted)return res.status(422).json({error:"No selectable text found. Scanned/image-only PDFs need OCR, which is not available yet."});
  const text=extracted.slice(0,60000);
  res.json({text,pages,characters:text.length,truncated:extracted.length>text.length});
 }catch(error){
  console.error("PDF extraction failed:",error.message);
  res.status(400).json({error:"Could not read this PDF. It may be damaged, encrypted or unsupported."});
 }
}
module.exports={extractPdf};
