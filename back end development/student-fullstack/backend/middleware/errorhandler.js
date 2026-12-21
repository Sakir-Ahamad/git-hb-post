const errorHandler=(error,req,res,next)=> {
  console.error(error.message);

  if(res.headersSent){
    return next(error);

  }
  // invalid json request
  if(error.type==="entity.parse.failed") {
    return res.status(400).json({
      message:"invalid json request"
    });
  }

  //unique constraint vilation
if(error.code==="23505"){
    return res.status(400).json({
        message:"A record with this unique value alredy exists"
    });
}

// forgin key voilation 
if(error.code==="23501") {
    return res.status(400).json({
        message:"invalid related record"
    });
} 
// unexpert  error
res.status(500).json({
    message:"internal server error"
});

};

export default errorHandler;