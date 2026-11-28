const errorhandler = (err,req,res,next)=>{
    console.error(err);
    res.status(err.status || 500).json({
        success: false,
        message: err.message || "internal server error"
    })
}

export default errorhandler;