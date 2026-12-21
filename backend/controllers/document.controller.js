const pdfParse=require("pdf-parse");
const ExcelJS=require("exceljs-hardened");
const mammoth=require("mammoth");

function decodeUpload(data,expectedType){
 if(typeof data!=="string")return null;
 const match=data.match(/^data:([\w.+-]+\/[\w.+-]+);base64,([A-Za-z0-9+/=]+)$/);
 if(!match||match[1]!==expectedType)return null;
 const buffer=Buffer.from(match[2],"base64");
 if(buffer.length<8||buffer.length>5*1024*1024)return null;
 return buffer;
}
function limitedText(value,limit){const text=String(value||"").replace(/\u0000/g,"").trim();return {text:text.slice(0,limit),truncated:text.length>limit};}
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
  const result=limitedText(parsed.text,60000);
  if(!result.text)return res.status(422).json({error:"No selectable text found. Scanned/image-only PDFs need OCR, which is not available yet."});
  res.json({...result,pages,characters:result.text.length});
 }catch(error){console.error("PDF extraction failed:",error.message);res.status(400).json({error:"Could not read this PDF. It may be damaged, encrypted or unsupported."});}
}
async function extractOffice(req,res){
 const kind=req.body?.kind;
 const type=kind==="xlsx"?"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet":kind==="docx"?"application/vnd.openxmlformats-officedocument.wordprocessingml.document":"";
 if(!type)return res.status(400).json({error:"Only XLSX Excel and DOCX Word files are supported."});
 const buffer=decodeUpload(req.body?.data,type);
 if(!buffer)return res.status(413).json({error:"Office file is invalid or larger than 5 MB."});
 if(buffer.subarray(0,2).toString("ascii")!=="PK")return res.status(400).json({error:"The Office document is not a valid file."});
 try{
  if(kind==="docx"){
   const result=await mammoth.extractRawText({buffer});
   const bounded=limitedText(result.value,50000);
   if(!bounded.text)return res.status(422).json({error:"No readable text was found in this Word document."});
   return res.json({text:bounded.text,characters:bounded.text.length,truncated:bounded.truncated,kind:"docx"});
  }
  const workbook=new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer,{maxEntryUncompressedSize:16*1024*1024,maxTotalUncompressedSize:64*1024*1024});
  const sections=[];
  let total=0,truncated=false,sheetCount=0;
  for(const sheet of workbook.worksheets){
   if(sheetCount>=10){truncated=true;break;}
   sheetCount++;
   sections.push("\n[Sheet: "+sheet.name+"]");
   const maxRow=Math.min(sheet.rowCount,300);
   for(let rowNumber=1;rowNumber<=maxRow&&total<40000;rowNumber++){
    const row=sheet.getRow(rowNumber);
    if(!row.hasValues)continue;
    const cells=[];
    row.eachCell({includeEmpty:false},(cell,colNumber)=>{
     if(colNumber>30)return;
     let value=cell.value;
     if(value&&typeof value==="object"){
      if(Array.isArray(value.richText))value=value.richText.map(part=>part.text||"").join("");
      else if(value.result!==undefined)value=value.result;
      else if(value.text!==undefined)value=value.text;
      else if(value.hyperlink)value=value.text||value.hyperlink;
      else value="";
     }
     cells.push(String(value??"").replace(/[\r\n]+/g," ").slice(0,500));
    });
    const line=cells.join("\t");
    if(line){sections.push(line);total+=line.length+1;}
   }
   if(sheet.rowCount>300||total>=40000)truncated=true;
   if(truncated)break;
  }
  const result=limitedText(sections.join("\n"),40000);
  if(!result.text)return res.status(422).json({error:"No readable spreadsheet data was found."});
  res.json({text:result.text,characters:result.text.length,truncated:truncated||result.truncated,kind:"xlsx",sheets:sheetCount});
 }catch(error){console.error("Office extraction failed:",error.message);res.status(400).json({error:"Could not read this Office file. It may be damaged, encrypted or unsupported."});}
}
module.exports={extractPdf,extractOffice};
