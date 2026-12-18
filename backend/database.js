const con= mysql.Createconnection({
        host:'localhost',
        user:'root',
        database:'',
        password:'',
});
con.connect(err=>{
    if(err) throw err,
    console.log("the database is well connected to the backend")
});